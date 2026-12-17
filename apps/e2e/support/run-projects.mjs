/* eslint-disable no-console -- a command-line script: its output is the console */
// Runs the end-to-end suite once per browser project, one after another, because all projects share one database
// that each run empties and seeds again. Every project runs even if an earlier one fails, then the summary says which.
// Pass Playwright's own arguments after `--` (a file name, `-g "text"`); to run one engine, give `--project=webkit`.
//
// An engine that cannot start on this machine is reported as SKIPPED, loudly, and is not counted as a pass. That
// is a gap in what was checked, never a result. Asking for it by name (`--project=firefox`) makes it a failure.
import { spawnSync } from 'node:child_process';
import { chromium, firefox, webkit } from '@playwright/test';

const ENGINE = { chrome: chromium, pixel: chromium, firefox, webkit, iphone: webkit };
const ALL = ['chrome', 'firefox', 'webkit', 'pixel', 'iphone'];
const args = process.argv.slice(2);
const named = args
  .filter((a) => a.startsWith('--project='))
  .map((a) => a.slice('--project='.length));
const rest = args.filter((a) => !a.startsWith('--project='));
const projects = named.length ? named : ALL;

/** Returns undefined when the engine starts, or the first line of why it did not. */
async function startFailure(project) {
  const options = project === 'chrome' || project === 'pixel' ? { channel: 'chrome' } : {};
  try {
    const browser = await ENGINE[project].launch(options);
    await browser.close();
    return undefined;
  } catch (error) {
    return String(error.message).split('\n')[0];
  }
}

const results = [];
for (const project of projects) {
  console.log(`\n=== ${project} ===`);
  const why = await startFailure(project);
  if (why) {
    console.log(`The ${project} browser cannot start on this machine: ${why}`);
    results.push({ project, status: named.length ? 'FAILED' : 'SKIPPED', why });
    continue;
  }
  const run = spawnSync('npx', ['playwright', 'test', `--project=${project}`, ...rest], {
    stdio: 'inherit',
  });
  results.push({ project, status: run.status === 0 ? 'passed' : 'FAILED' });
}

console.log('\n=== Summary ===');
for (const { project, status, why } of results) {
  console.log(`${status.padEnd(8)} ${project}${why ? `  (${why})` : ''}`);
}
if (results.some((r) => r.status === 'SKIPPED')) {
  console.log('\nSKIPPED means that browser was NOT tested in this run.');
}
process.exit(results.every((r) => r.status === 'passed' || r.status === 'SKIPPED') ? 0 : 1);
