import { describe, expect, it } from 'vitest';
import {
  checkSummaryDraft,
  isSummaryPair,
  summaryTagLabel,
  summaryTagTone,
  SUMMARY_ASPECT_IDS,
} from './index';

const GOOD_TEXT =
  'Children love playing this one again and again. Several buyers say the pieces feel solid.';

const draft = (over: Record<string, unknown> = {}) => ({
  enough: true,
  text: GOOD_TEXT,
  tags: [{ aspect: 'fun', value: 'high', mentions: 3 }],
  ...over,
});

describe('summary words', () => {
  it("prints the labels we chose, never the model's words", () => {
    expect(summaryTagLabel('fun', 'high')).toBe('Fun: high');
    expect(summaryTagLabel('rules', 'confusing')).toBe('Rules: confusing');
    expect(summaryTagLabel('age', 'older')).toBe('Age fit: better for older kids');
    expect(summaryTagLabel('fun', 'sturdy')).toBe('');
  });

  it('knows which pairs belong together', () => {
    expect(isSummaryPair('rules', 'easy')).toBe(true);
    expect(isSummaryPair('rules', 'high')).toBe(false);
    expect(isSummaryPair('nope', 'high')).toBe(false);
  });

  it('gives every aspect a good, a neutral and a watch tone where it has them', () => {
    expect(summaryTagTone('fun', 'high')).toBe('good');
    expect(summaryTagTone('fun', 'mixed')).toBe('neutral');
    expect(summaryTagTone('value', 'poor')).toBe('watch');
  });
});

describe('checkSummaryDraft', () => {
  it('accepts a well-formed answer', () => {
    const result = checkSummaryDraft(draft(), 3);
    expect(result).toEqual({
      ok: true,
      summary: { text: GOOD_TEXT, tags: [{ aspect: 'fun', value: 'high', mentions: 3 }] },
    });
  });

  it('treats "not enough to say" as no summary, not as an error', () => {
    expect(checkSummaryDraft(draft({ enough: false, text: '', tags: [] }), 3)).toEqual({
      ok: true,
      summary: null,
    });
  });

  it('drops a tag with fewer than 2 reviews behind it, and keeps the rest', () => {
    const tags = [
      { aspect: 'fun', value: 'high', mentions: 3 },
      { aspect: 'rules', value: 'confusing', mentions: 1 },
    ];
    const result = checkSummaryDraft(draft({ tags }), 3);
    expect(result.ok && result.summary?.tags.map((t) => t.aspect)).toEqual(['fun']);
  });

  it('orders by support, then by our order, and keeps at most 4', () => {
    const tags = [
      { aspect: 'durability', value: 'sturdy', mentions: 2 },
      { aspect: 'quality', value: 'high', mentions: 2 },
      { aspect: 'fun', value: 'high', mentions: 2 },
      { aspect: 'value', value: 'good', mentions: 4 },
      { aspect: 'setup', value: 'quick', mentions: 2 },
    ];
    const result = checkSummaryDraft(draft({ tags }), 5);
    expect(result.ok && result.summary?.tags.map((t) => t.aspect)).toEqual([
      'value',
      'fun',
      'quality',
      'setup',
    ]);
  });

  it.each([
    ['one sentence', 'Children love this game.'],
    ['four sentences', 'It is fun. It is sturdy. It is clear. It is cheap.'],
    ['a number', 'Children love it. Some say 5 of them play daily.'],
    ['a link', 'Children love it. See www.example.org for more.'],
    ['markup', 'Children love it. <b>Some</b> say it is sturdy.'],
    ['a line break', 'Children love it.\nSome say it is sturdy.'],
    ['too long', `${'Children love this game a lot. '.repeat(2)}${'x'.repeat(320)}.`],
    ['an empty text', ''],
  ])('refuses %s, with a reason the model can be reminded of', (_name, text) => {
    const result = checkSummaryDraft(draft({ text }), 3);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.reason.length).toBeGreaterThan(5);
  });

  it('refuses an unknown id, a wrong pair, a repeated aspect and an impossible count', () => {
    const bad = (tags: unknown) => checkSummaryDraft(draft({ tags }), 3).ok;
    expect(bad([{ aspect: 'colour', value: 'high', mentions: 2 }])).toBe(false);
    expect(bad([{ aspect: 'rules', value: 'high', mentions: 2 }])).toBe(false);
    expect(
      bad([
        { aspect: 'fun', value: 'high', mentions: 2 },
        { aspect: 'fun', value: 'low', mentions: 2 },
      ]),
    ).toBe(false);
    expect(bad([{ aspect: 'fun', value: 'high', mentions: 4 }])).toBe(false);
  });

  it('refuses anything that is not the agreed shape', () => {
    expect(checkSummaryDraft('hello', 3).ok).toBe(false);
    expect(checkSummaryDraft({ text: GOOD_TEXT }, 3).ok).toBe(false);
    expect(checkSummaryDraft(null, 3).ok).toBe(false);
  });

  it('lists the aspects in a fixed order', () => {
    expect(SUMMARY_ASPECT_IDS[0]).toBe('fun');
    expect(SUMMARY_ASPECT_IDS).toHaveLength(7);
  });
});
