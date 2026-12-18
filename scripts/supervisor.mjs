// Runs the API and the web app side by side in one service (spec 008). Plain Node, no packages, and nothing here
// knows about the shop: it starts two programs, waits for the first to be healthy, and keeps them together.

const DEFAULT_API_PORT = 4000;
const START_TIMEOUT_MS = 60_000;
const POLL_MS = 500;
const THIS_MACHINE = ['127.0.0.1', 'localhost', '[::1]'];

/** The port the API listens on inside this service. It comes from `API_URL`, so there is one place to set it. */
export function apiPortFrom(apiUrl) {
  const url = new URL(apiUrl || `http://127.0.0.1:${DEFAULT_API_PORT}`);
  if (!THIS_MACHINE.includes(url.hostname)) {
    throw new Error(
      'API_URL must be an address on this machine (for example http://127.0.0.1:4000) when the web app and the API run in one service.',
    );
  }
  return Number(url.port || DEFAULT_API_PORT);
}

/** What to start, with each program's own `PORT`. `webPort` is the one the host makes public. */
export function planServices({ env, webPort, apiEntry, nextBin, webDir }) {
  const apiPort = apiPortFrom(env.API_URL);
  if (apiPort === webPort) {
    throw new Error(`The API and the web app cannot both use port ${webPort}. Change API_URL.`);
  }
  return {
    healthUrl: `http://127.0.0.1:${apiPort}/api/health`,
    api: {
      name: 'api',
      command: process.execPath,
      args: [apiEntry],
      env: { ...env, PORT: String(apiPort) },
    },
    web: {
      name: 'web',
      command: process.execPath,
      args: [nextBin, 'start', '--port', String(webPort)],
      cwd: webDir,
      env: { ...env, PORT: String(webPort) },
    },
  };
}

async function waitForHealth({ url, fetchFn, sleep, now, timeoutMs, giveUp }) {
  const deadline = now() + timeoutMs;
  while (now() < deadline) {
    if (giveUp()) return false;
    try {
      if ((await fetchFn(url)).ok) return true;
    } catch {
      // Not listening yet.
    }
    await sleep(POLL_MS);
  }
  throw new Error(
    `The API did not report healthy within ${timeoutMs / 1000} seconds. Check its settings and the database address.`,
  );
}

/** Keeps track of the programs we started, and stops them all when one stops or the host asks. */
function createGroup({ spawn, log }) {
  const running = [];
  let stopping = false;
  let exitCode = 0;
  let finish;
  const done = new Promise((resolve) => {
    finish = resolve;
  });
  const settleIfAllStopped = () => {
    if (stopping && running.every((entry) => !entry.alive)) finish(exitCode);
  };
  const stop = (signal = 'SIGTERM') => {
    stopping = true;
    for (const entry of running) if (entry.alive) entry.child.kill(signal);
    settleIfAllStopped();
  };
  const fail = (message) => {
    if (!stopping) {
      log(message);
      exitCode = 1;
    }
    stop();
  };
  const launch = (service) => {
    const child = spawn(service.command, service.args, {
      cwd: service.cwd,
      env: service.env,
      stdio: 'inherit',
    });
    const entry = { name: service.name, child, alive: true };
    running.push(entry);
    log(`${service.name} starting on port ${service.env.PORT}`);
    child.on('exit', (code, signal) => {
      entry.alive = false;
      if (!stopping)
        fail(`${service.name} stopped (${signal ?? `code ${code}`}); stopping the rest.`);
      settleIfAllStopped();
    });
    return entry;
  };
  return { launch, stop, fail, done, isStopping: () => stopping };
}

/**
 * Starts the API, then the web app once the API answers its health check. If either program stops, the other is
 * stopped and the exit code is 1 (so the host restarts the service). `stop()` is the host asking us to finish: exit 0.
 */
export function runServices(plan, deps) {
  const { fetchFn, sleep, now, timeoutMs = START_TIMEOUT_MS } = deps;
  const group = createGroup(deps);
  const begin = async () => {
    const api = group.launch(plan.api);
    const healthy = await waitForHealth({
      url: plan.healthUrl,
      fetchFn,
      sleep,
      now,
      timeoutMs,
      giveUp: () => group.isStopping() || !api.alive,
    });
    if (healthy) group.launch(plan.web);
  };
  begin().catch((error) => group.fail(error.message));
  return { done: group.done, stop: group.stop };
}
