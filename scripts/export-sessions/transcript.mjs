// Turns the records of one saved Claude Code session into readable Markdown, one file's worth per UTC day.
// Kept: what you wrote, what Claude answered, one line per tool call, and your answers to multiple-choice questions.
// Left out: tool output (file contents, database rows, logs), private reasoning, and text the program injects on its own
// (reminders, loaded skill instructions, the summaries written when a long session is compacted).
import { redact } from './redact.mjs';

const PROJECT_ROOT = '/Users/muhammedfahiz/My Projects/playpeak/';
const DETAIL_LIMIT = 160;
const ANSWER_LIMIT = 800;

const truncate = (text, limit) =>
  text.length > limit ? `${text.slice(0, limit).trimEnd()} …` : text;
const oneLine = (text) => text.replace(/\s+/g, ' ').trim();

/** The text a person typed: reminders and pasted-content ids removed, loaded skills reduced to a note. */
export function cleanUserText(raw) {
  if (raw.includes('Base directory for this skill')) return '[a skill was loaded]';
  return raw
    .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '')
    .replace(/<pasted_content id="[^"]*">/g, '<pasted_content>')
    .trim();
}

const textBlocks = (content) =>
  typeof content === 'string'
    ? [content]
    : (content ?? []).filter((block) => block?.type === 'text').map((block) => block.text);

const toolDetail = (name, input = {}) => {
  const path = typeof input.file_path === 'string' ? input.file_path.replace(PROJECT_ROOT, '') : '';
  const text =
    input.description ?? input.query ?? input.command ?? input.prompt ?? input.skill ?? path;
  return `${name}${text ? `: ${truncate(oneLine(String(text)), DETAIL_LIMIT)}` : ''}`;
};

/** What a tool result says, but only for answers you gave to Claude's questions. */
const answerText = (block) => {
  const parts = Array.isArray(block.content)
    ? block.content.map((part) => part.text ?? '')
    : [block.content ?? ''];
  return truncate(oneLine(parts.join(' ')), ANSWER_LIMIT);
};

const SKIPPED = (record) => record.isSidechain || record.isMeta || record.isCompactSummary;

/** Reads the records in order and returns the entries to print: `{ day, time, kind, text }`. */
export function entriesFrom(records) {
  const context = { entries: [], toolNames: new Map(), when: {} };
  for (const record of records) {
    const stamp = record.timestamp ?? '';
    if (!stamp || SKIPPED(record)) continue;
    context.when = { day: stamp.slice(0, 10), time: stamp.slice(11, 16) };
    if (record.type === 'assistant') addAssistant(context, record.message?.content);
    if (record.type === 'user') addUser(context, record.message?.content);
  }
  return context.entries;
}

const blocksOf = (content) => (Array.isArray(content) ? content : []);
const add = ({ entries, when }, kind, text) => entries.push({ ...when, kind, text });

function addAssistant(context, content) {
  for (const block of blocksOf(content)) {
    if (block.type === 'text' && block.text.trim()) add(context, 'claude', block.text.trim());
    if (block.type === 'tool_use') {
      context.toolNames.set(block.id, block.name);
      add(context, 'tool', toolDetail(block.name, block.input));
    }
  }
}

const isAnswer = (context, block) =>
  block.type === 'tool_result' &&
  context.toolNames.get(block.tool_use_id) === 'AskUserQuestion' &&
  !block.is_error;

function addUser(context, content) {
  for (const block of blocksOf(content)) {
    if (isAnswer(context, block))
      add(context, 'you', `(answer to a question) ${answerText(block)}`);
    if (block.type === 'image') add(context, 'you', '[an image was attached]');
  }
  for (const text of textBlocks(content)) {
    const cleaned = cleanUserText(text);
    if (cleaned) add(context, 'you', cleaned);
  }
}

const HEADINGS = { you: (time) => `## You, ${time} UTC`, claude: () => '## Claude' };
const DAY_TOP = (day) => [
  `# Play Peak session, ${day}`,
  '',
  'All times are UTC. Secrets and personal details are removed.',
  '',
];

/** The lines that open a new speaker's turn, or none when the same speaker carries on. */
function turnHeading(state, entry) {
  const group = entry.kind === 'tool' ? 'claude' : entry.kind;
  const same = group === state.speaker && entry.day === state.day && group !== 'you';
  Object.assign(state, { speaker: group, day: entry.day });
  return same ? [] : [HEADINGS[group](entry.time), ''];
}

/** Groups entries into days. Each day is Markdown text with a heading per speaker change. Counts go in `counts`. */
export function renderDays(entries, counts = {}) {
  const days = new Map();
  const state = { speaker: null, day: null, lastKind: null };
  for (const entry of entries) {
    const lines = days.get(entry.day) ?? DAY_TOP(entry.day);
    const heading = turnHeading(state, entry);
    // A list of tool calls ends with a blank line before anything else follows it.
    if (state.lastKind === 'tool' && (heading.length || entry.kind !== 'tool')) lines.push('');
    lines.push(...heading);
    const text = redact(entry.text, counts).text;
    if (entry.kind === 'tool') lines.push(`- ${text}`);
    else lines.push(text, '');
    state.lastKind = entry.kind;
    days.set(entry.day, lines);
  }
  return new Map([...days].map(([day, lines]) => [day, `${lines.join('\n').trimEnd()}\n`]));
}
