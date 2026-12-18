// Tests for the one-service launcher (spec 008, ONE-1 to ONE-4). Run with `bun test scripts`.
import { EventEmitter } from 'node:events';
import { describe, expect, test } from 'bun:test';
import { apiPortFrom, planServices, runServices } from './supervisor.mjs';

const SECRET = 'super-secret-value-123';
const env = { API_URL: 'http://127.0.0.1:4000', INTERNAL_API_KEY: SECRET, PORT: '10000' };
const plan = () =>
  planServices({
    env,
    webPort: 10000,
    apiEntry: '/app/api.js',
    nextBin: '/app/next',
    webDir: '/app/web',
  });

/** Fake programs: record what was started and let a test end one. */
function harness({ healthy = true } = {}) {
  const started = [];
  const logs = [];
  let clock = 0;
  const spawn = (command, args, options) => {
    const child = Object.assign(new EventEmitter(), {
      kill(signal) {
        started.find((s) => s.child === child).killedWith = signal;
        queueMicrotask(() => child.emit('exit', null, signal));
      },
    });
    started.push({ command, args, options, child, killedWith: undefined });
    return child;
  };
  const deps = {
    spawn,
    fetchFn: async () => ({ ok: healthy }),
    sleep: async (ms) => {
      clock += ms;
      await Promise.resolve();
    },
    now: () => clock,
    log: (line) => logs.push(line),
    timeoutMs: 2000,
  };
  return { started, logs, deps };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

describe('apiPortFrom', () => {
  test('takes the port from the address, with 4000 as the default', () => {
    expect(apiPortFrom('http://127.0.0.1:4300')).toBe(4300);
    expect(apiPortFrom(undefined)).toBe(4000);
  });
  test('refuses an address outside this machine', () => {
    expect(() => apiPortFrom('https://api.example.com')).toThrow(/on this machine/);
  });
});

describe('planServices', () => {
  test('gives each program its own port and keeps the settings', () => {
    const p = plan();
    expect(p.api.env.PORT).toBe('4000');
    expect(p.web.env.PORT).toBe('10000');
    expect(p.web.args).toEqual(['/app/next', 'start', '--port', '10000']);
    expect(p.api.env.INTERNAL_API_KEY).toBe(SECRET);
    expect(p.healthUrl).toBe('http://127.0.0.1:4000/api/health');
  });
  test('refuses the same port for both', () => {
    expect(() =>
      planServices({ env: { API_URL: 'http://127.0.0.1:10000' }, webPort: 10000 }),
    ).toThrow(/cannot both use port 10000/);
  });
});

describe('runServices', () => {
  test('starts the web app only after the API is healthy (ONE-1)', async () => {
    const { started, deps } = harness();
    runServices(plan(), deps);
    expect(started).toHaveLength(1);
    await tick();
    expect(started.map((s) => s.options.env.PORT)).toEqual(['4000', '10000']);
  });

  test('stops with a clear message when the API never becomes healthy (ONE-1)', async () => {
    const { started, logs, deps } = harness({ healthy: false });
    const { done } = runServices(plan(), deps);
    expect(await done).toBe(1);
    expect(started).toHaveLength(1);
    expect(started[0].killedWith).toBe('SIGTERM');
    expect(logs.join('\n')).toContain('did not report healthy within 2 seconds');
  });

  test('stops the other program and exits 1 when one stops (ONE-2)', async () => {
    const { started, deps } = harness();
    const { done } = runServices(plan(), deps);
    await tick();
    started[1].child.emit('exit', 1, null);
    expect(await done).toBe(1);
    expect(started[0].killedWith).toBe('SIGTERM');
  });

  test('passes a stop request to both and exits 0 (ONE-3)', async () => {
    const { started, deps } = harness();
    const { done, stop } = runServices(plan(), deps);
    await tick();
    stop('SIGTERM');
    expect(await done).toBe(0);
    expect(started.map((s) => s.killedWith)).toEqual(['SIGTERM', 'SIGTERM']);
  });

  test('never writes a setting value to the log (ONE-4)', async () => {
    const { logs, started, deps } = harness();
    const { done } = runServices(plan(), deps);
    await tick();
    started[0].child.emit('exit', 1, null);
    await done;
    expect(logs.length).toBeGreaterThan(0);
    expect(logs.join('\n')).not.toContain(SECRET);
  });
});
