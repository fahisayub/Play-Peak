// Exports every saved Claude Code session of this project into readable Markdown in `logs/` (DECISIONS 180).
//   bun run logs:export                      reads ~/.claude/projects/<this project>/ and writes logs/
//   node scripts/export-sessions.mjs --from <folder> --out <folder>
// Nothing is written unless the finished text passes the leak check in `export-sessions/redact.mjs`.
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { redact, findLeaks } from './export-sessions/redact.mjs';
import { entriesFrom, renderDays } from './export-sessions/transcript.mjs';

const DAY_FILE = /^\d{4}-\d{2}-\d{2}\.md$/;

/** Claude Code names a project's folder after its path, every character that is not a letter or digit becoming "-". */
export const projectFolder = (cwd) =>
  join(homedir(), '.claude', 'projects', cwd.replace(/[^A-Za-z0-9]/g, '-'));

export const parseRecords = (text) =>
  text.split('\n').flatMap((line) => {
    try {
      return line.trim() ? [JSON.parse(line)] : [];
    } catch {
      return [];
    }
  });

const summarise = (id, records) => {
  const stamps = records
    .map((r) => r.timestamp)
    .filter(Boolean)
    .sort();
  return {
    id: id.slice(0, 8),
    first: stamps[0] ?? '',
    last: stamps.at(-1) ?? '',
    messages: records.filter(
      (r) => r.type === 'user' && !r.isMeta && !r.isCompactSummary && !r.toolUseResult,
    ).length,
    compactions: records.filter((r) => r.isCompactSummary).length,
  };
};

const sessionNote = (s) =>
  `- Session \`${s.id}\`: ${s.first.slice(0, 16).replace('T', ' ')} to ${s.last.slice(0, 16).replace('T', ' ')} UTC, ${s.messages} of your messages, ${s.compactions} context summaries (left out: they repeat what is already here).`;

function readme(sessions, counts) {
  const removed = Object.entries(counts)
    .sort()
    .map(([rule, n]) => `- ${rule}: ${n}`);
  return [
    '# Session logs',
    '',
    'The conversation between the owner and Claude Code while Play Peak was planned and built, one file per day (UTC). Made by `bun run logs:export` (`scripts/export-sessions.mjs`); do not edit by hand, run it again instead.',
    '',
    '## What is in the files',
    '',
    "What the owner wrote, what Claude answered, one line per tool call, and the owner's answers to multiple-choice questions.",
    '',
    '## What is not',
    '',
    "Tool output (file contents, database rows, logs), Claude's private reasoning, text the program adds on its own (reminders, loaded skill instructions, compaction summaries), and the one small helper-agent transcript.",
    '',
    '## Secrets and personal details',
    '',
    'Removed before writing, and the finished files are scanned again: the export stops without writing if anything is left. It replaces email addresses (except `example.com` and the GitHub no-reply address), connection strings and addresses with a login inside, Razorpay, Google, GitHub and cloud keys, tokens, cookies, passwords and values of settings named like a secret, long random-looking strings, IP addresses, phone numbers and the local user name. Counts of what was replaced (never the content):',
    '',
    ...(removed.length ? removed : ['- nothing']),
    '',
    '## Sessions',
    '',
    ...sessions.map(sessionNote),
    '',
    'The log is a snapshot: the conversation that produced it was still going when it was made.',
    '',
  ].join('\n');
}

/** Builds the whole `logs/` folder in memory from `[{ id, records }]`. Returns `{ files, leaks, counts }`. */
export function buildLogs(sessions) {
  const counts = {};
  const merged = new Map();
  for (const { records } of sessions) {
    for (const [day, text] of renderDays(entriesFrom(records), counts)) {
      const before = merged.get(day);
      merged.set(day, before ? `${before}\n---\n\n${text}` : text);
    }
  }
  const files = new Map([...merged].sort().map(([day, text]) => [`${day}.md`, text]));
  const summaries = sessions.map(({ id, records }) => summarise(id, records));
  files.set('README.md', redact(readme(summaries, counts), {}).text);
  const leaks = [...files].flatMap(([name, text]) =>
    findLeaks(text).map((leak) => ({ file: name, ...leak })),
  );
  return { files, leaks, counts };
}

async function loadSessions(from) {
  const names = (await readdir(from)).filter((name) => name.endsWith('.jsonl'));
  return Promise.all(
    names.map(async (name) => ({
      id: name.replace('.jsonl', ''),
      records: parseRecords(await readFile(join(from, name), 'utf8')),
    })),
  );
}

async function main(argv) {
  const option = (flag, fallback) =>
    argv.includes(flag) ? argv[argv.indexOf(flag) + 1] : fallback;
  const from = resolve(option('--from', projectFolder(process.cwd())));
  const out = resolve(option('--out', 'logs'));
  const { files, leaks, counts } = buildLogs(await loadSessions(from));
  if (leaks.length) {
    console.error(
      `Stopped: ${leaks.length} possible leak(s) left after cleaning. Nothing was written.`,
    );
    for (const leak of leaks.slice(0, 20))
      console.error(`  ${leak.file} line ${leak.line}: ${leak.rule}`);
    process.exit(1);
  }
  await mkdir(out, { recursive: true });
  for (const name of await readdir(out)) if (DAY_FILE.test(name)) await rm(join(out, name));
  for (const [name, text] of files) await writeFile(join(out, name), text);
  console.log(`Wrote ${files.size} files to ${out}. Replaced: ${JSON.stringify(counts)}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
