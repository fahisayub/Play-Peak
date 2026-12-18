// Tests for turning a saved session into readable days, and for the whole export (DECISIONS 180).
import { describe, expect, test } from 'bun:test';
import { buildLogs, parseRecords, projectFolder } from '../export-sessions.mjs';
import { cleanUserText, entriesFrom, renderDays } from './transcript.mjs';

const at = (time, day = '2026-12-14') => `${day}T${time}:00.000Z`;
const user = (time, content, extra = {}) => ({
  type: 'user',
  timestamp: at(time),
  message: { content },
  ...extra,
});
const claude = (time, content, extra = {}) => ({
  type: 'assistant',
  timestamp: at(time),
  message: { content },
  ...extra,
});
const say = (text) => [{ type: 'text', text }];
const tool = (id, name, input) => [{ type: 'tool_use', id, name, input }];

const session = [
  user('06:04', 'Please build the shop.'),
  claude('06:05', [
    { type: 'thinking', thinking: 'private thoughts' },
    ...say('I will start with the plan.'),
  ]),
  claude(
    '06:05',
    tool('t1', 'Bash', { command: 'bun run check', description: 'Run the full check' }),
  ),
  claude(
    '06:06',
    tool('t2', 'Read', { file_path: '/Users/muhammedfahiz/My Projects/playpeak/README.md' }),
  ),
  user('06:06', [
    { type: 'tool_result', tool_use_id: 't1', content: 'FILE CONTENTS THAT MUST NOT APPEAR' },
  ]),
  claude('06:07', say('Done.')),
  claude('06:08', tool('q1', 'AskUserQuestion', { questions: [{ question: 'Which one?' }] })),
  user('06:09', [{ type: 'tool_result', tool_use_id: 'q1', content: 'User has answered: "A"' }]),
  user('23:59', 'Late message.'),
  claude('00:01', say('Next day reply.'), { timestamp: at('00:01', '2026-12-15') }),
];

describe('what is kept and what is left out', () => {
  const days = renderDays(entriesFrom(session));
  const first = days.get('2026-12-14');

  test('one file per UTC day, in order', () => {
    expect([...days.keys()]).toEqual(['2026-12-14', '2026-12-15']);
    expect(days.get('2026-12-15')).toContain('Next day reply.');
  });

  test("your words, Claude's words and one line per tool call are kept", () => {
    expect(first).toContain('## You, 06:04 UTC\n\nPlease build the shop.');
    expect(first).toContain('I will start with the plan.');
    expect(first).toContain('- Bash: Run the full check\n- Read: README.md');
  });

  test('private reasoning and tool output are not kept', () => {
    expect(first).not.toContain('private thoughts');
    expect(first).not.toContain('FILE CONTENTS');
  });

  test('your answer to a multiple-choice question is kept', () => {
    expect(first).toContain('(answer to a question) User has answered: "A"');
  });

  test('program-added text, helper-agent work and compaction summaries are skipped', () => {
    const records = [
      user('07:00', 'a skill\nBase directory for this skill: /x\nsteps'),
      user('07:01', 'summary text', { isCompactSummary: true }),
      user('07:02', 'meta', { isMeta: true }),
      claude('07:03', say('helper work'), { isSidechain: true }),
      user('07:04', 'hello <system-reminder>hidden reminder</system-reminder>'),
    ];
    const text = renderDays(entriesFrom(records)).get('2026-12-14');
    expect(text).toContain('[a skill was loaded]');
    for (const gone of ['summary text', 'meta', 'helper work', 'hidden reminder'])
      expect(text).not.toContain(gone);
    expect(text).toContain('hello');
  });

  test('pasted-content ids are removed', () => {
    expect(cleanUserText('<pasted_content id="4642">hi</pasted_content id="4642">')).toContain(
      '<pasted_content>hi',
    );
  });
});

describe('the whole export', () => {
  const secret = ['AKIA', 'ABCDEFGHIJKLMNOP'].join('');
  const records = [
    user(
      '08:00',
      `use key ${secret} and mail ${['me', '@', 'gmail.com'].join('')} from /Users/muhammedfahiz/x`,
    ),
    claude('08:01', say('Noted.')),
  ];

  test('secrets and personal details never reach the files, and the check passes', () => {
    const { files, leaks, counts } = buildLogs([{ id: 'abcdef123456', records }]);
    const text = [...files.values()].join('\n');
    for (const gone of [secret, 'gmail.com', 'muhammedfahiz']) expect(text).not.toContain(gone);
    expect(leaks).toEqual([]);
    expect(counts).toMatchObject({ 'service-key': 1, email: 1, 'local-user': 1 });
    expect([...files.keys()]).toEqual(['2026-12-14.md', 'README.md']);
    expect(files.get('README.md')).toContain('`abcdef12`');
  });

  test('the report lists counts and sessions, never the removed content', () => {
    const readme = buildLogs([{ id: 'abcdef123456', records }]).files.get('README.md');
    expect(readme).toContain('- service-key: 1');
    expect(readme).toContain('1 of your messages');
  });

  test("records that cannot be read are skipped and the project folder name follows Claude Code's", () => {
    expect(parseRecords('{"a":1}\nnot json\n\n{"b":2}')).toEqual([{ a: 1 }, { b: 2 }]);
    expect(projectFolder('/Users/x/My Projects/playpeak')).toMatch(
      /-Users-x-My-Projects-playpeak$/,
    );
  });
});
