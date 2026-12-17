import { Types } from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startShop, type Shop } from '../../../test/shop-fixture';
import { createFakeSummarizer } from '../../platform/ai/providers/fake/fake.summarizer';
import { createPinoLogger } from '../../platform/logging/providers/pino/pino.logger';
import { createMongoProductRepository } from '../products';
import { createMongoReviewRepository } from './review.repository.mongo';
import { createMongoSummaryRepository } from './summary.repository.mongo';
import { createSummaryService, type SummaryService, type SummaryTiming } from './summary.service';

const TIMING: SummaryTiming = { waitMs: 30_000, cooldownMs: 600_000, dailyLimit: 100 };
const START = Date.UTC(2026, 11, 17, 10, 0, 0);

let shop: Shop;
beforeAll(async () => {
  shop = await startShop();
}, 60_000);
afterAll(() => shop.close());

const db = () => shop.c.database.connection;
beforeEach(async () => {
  for (const name of ['reviews', 'review_summaries', 'ai_usage'])
    await db().collection(name).deleteMany({});
});

/** Reviews put straight into the database, so each test sets up exactly the state it needs. */
async function addReviews(
  slug: string,
  specs: { body?: string; title?: string; rating?: number; status?: string }[],
) {
  const game = await shop.product(slug);
  const docs = specs.map((spec, index) => ({
    productId: new Types.ObjectId(game.id),
    userId: new Types.ObjectId(),
    orderId: new Types.ObjectId(),
    rating: spec.rating ?? 5,
    ...(spec.title ? { title: spec.title } : {}),
    ...(spec.body ? { body: spec.body } : {}),
    authorName: 'Asha',
    status: spec.status ?? 'published',
    version: 0,
    createdAt: new Date(START - index * 1000),
    updatedAt: new Date(START),
  }));
  const { insertedIds } = await db().collection('reviews').insertMany(docs);
  await syncCount(slug);
  return { game, ids: Object.values(insertedIds).map(String) };
}

/** What the shop itself keeps in step: the published count on the product. */
async function syncCount(slug: string) {
  const game = await shop.product(slug);
  const ratingCount = await db()
    .collection('reviews')
    .countDocuments({ productId: new Types.ObjectId(game.id), status: 'published' });
  await db().collection('products').updateOne({ slug }, { $set: { ratingCount } });
}

const WORDS = [
  { body: 'Great fun for the whole family.' },
  { title: 'Solid', body: 'Pieces feel sturdy.' },
  { body: 'Kids ask for it again.' },
];

function setup(
  over: {
    summarizer?: ReturnType<typeof createFakeSummarizer> | null;
    timing?: SummaryTiming;
  } = {},
) {
  const fake = over.summarizer === null ? null : (over.summarizer ?? createFakeSummarizer());
  let time = START;
  const jobs: { key: string; delayMs: number; job: () => Promise<void> }[] = [];
  const reports: { error: unknown; context: Record<string, string> }[] = [];
  const service: SummaryService = createSummaryService({
    summaries: createMongoSummaryRepository(db()),
    reviews: createMongoReviewRepository(db()),
    products: createMongoProductRepository(db()),
    summarizer: fake,
    scheduler: { schedule: (key, delayMs, job) => void jobs.push({ key, delayMs, job }) },
    now: () => new Date(time),
    logger: createPinoLogger({ level: 'silent' }),
    report: (error, context) => void reports.push({ error, context }),
    timing: over.timing ?? TIMING,
  });
  return { service, fake, jobs, reports, advance: (ms: number) => void (time += ms) };
}

const record = (productId: string) =>
  db()
    .collection('review_summaries')
    .findOne({ productId: new Types.ObjectId(productId) });

describe('writing a summary (SUM-1, SUM-7)', () => {
  it('writes one from 3 reviews with words, sending only stars, title and text', async () => {
    const { service, fake } = setup();
    const { game } = await addReviews('catan', WORDS);
    expect(await service.rebuild(game.id)).toBe('ready');
    const view = await service.forSlug('catan');
    expect(view).toMatchObject({ reviewCount: 3, text: expect.stringContaining('Customers') });
    expect(view?.tags.map((tag) => tag.label)).toEqual(['Fun: high', 'Quality: high']);
    expect(view?.tags[0]).toMatchObject({ aspect: 'fun', tone: 'good' });
    const sent = fake!.calls[0]!;
    expect(sent.productName).toBe(game.name);
    expect(sent.reviews).toHaveLength(3);
    for (const review of sent.reviews)
      expect(Object.keys(review).every((key) => ['rating', 'title', 'body'].includes(key))).toBe(
        true,
      );
    expect(JSON.stringify(sent)).not.toMatch(/Asha|[0-9a-f]{24}/);
  });

  it('needs 3 reviews with words: star-only ones count in the average but give nothing to read', async () => {
    const { service, fake } = setup();
    const { game } = await addReviews('catan', [WORDS[0]!, WORDS[1]!, { rating: 5 }]);
    expect(await service.rebuild(game.id)).toBe('none');
    expect(fake!.calls).toHaveLength(0);
    expect(await service.forSlug('catan')).toBeNull();
  });

  it('shows nothing when the model says the reviews say too little, and clears an older summary', async () => {
    const { service, fake } = setup();
    const { game } = await addReviews('catan', WORDS);
    await service.rebuild(game.id);
    fake!.answerNext({ enough: false, text: '', tags: [] });
    expect(await service.rebuild(game.id, { force: true })).toBe('none');
    expect(await service.forSlug('catan')).toBeNull();
    expect((await record(game.id))?.text).toBeUndefined();
  });

  it('retries once with the reason when the first answer breaks a rule, then keeps the good one (SUM-8)', async () => {
    const { service, fake } = setup();
    const { game } = await addReviews('catan', WORDS);
    fake!.answerNext({ enough: true, text: 'One sentence only.', tags: [] });
    expect(await service.rebuild(game.id)).toBe('ready');
    expect(fake!.calls).toHaveLength(2);
    expect(fake!.calls[1]!.reminder).toMatch(/sentences/);
  });

  it('gives up after two bad answers and tells a person, because the answer shape may have changed', async () => {
    const { service, fake, reports } = setup();
    const { game } = await addReviews('catan', WORDS);
    fake!.answerNext({ nope: true });
    fake!.answerNext({ nope: true });
    expect(await service.rebuild(game.id)).toBe('failed');
    expect(reports).toHaveLength(1);
    expect((await record(game.id))?.lastFailure).toBe('shape');
    expect(await service.forSlug('catan')).toBeNull();
  });
});

describe('what a page view does (SUM-3, SUM-5, SUM-6)', () => {
  it('never calls the writer', async () => {
    const { service, fake } = setup();
    const { game } = await addReviews('catan', WORDS);
    await service.rebuild(game.id);
    const calls = fake!.calls.length;
    fake!.failNext('down');
    for (let i = 0; i < 3; i++) expect(await service.forSlug('catan')).not.toBeNull();
    expect(fake!.calls).toHaveLength(calls);
  });

  it('hides the summary at once when a review it used is rejected, and when one is edited', async () => {
    const { service } = setup();
    const { game, ids } = await addReviews('catan', WORDS);
    await service.rebuild(game.id);
    await db()
      .collection('reviews')
      .updateOne({ _id: new Types.ObjectId(ids[0]) }, { $set: { status: 'rejected' } });
    await syncCount('catan');
    expect(await service.forSlug('catan')).toBeNull();
  });

  it('hides it when a used review was edited and approved again (the version moved on)', async () => {
    const { service } = setup();
    const { game, ids } = await addReviews('catan', WORDS);
    await service.rebuild(game.id);
    await db()
      .collection('reviews')
      .updateOne({ _id: new Types.ObjectId(ids[1]) }, { $inc: { version: 1 } });
    expect(await service.forSlug('catan')).toBeNull();
  });

  it('keeps showing the summary when a new review is added, and starts a rebuild only after the pause', async () => {
    const { service, jobs, advance } = setup();
    const { game } = await addReviews('catan', WORDS);
    await service.rebuild(game.id);
    await addReviews('catan', [{ body: 'A fourth opinion.' }]);
    expect(await service.forSlug('catan')).not.toBeNull();
    expect(jobs).toHaveLength(0);
    advance(TIMING.cooldownMs + 1);
    expect(await service.forSlug('catan')).not.toBeNull();
    expect(jobs).toMatchObject([{ key: game.id, delayMs: 0 }]);
    await jobs[0]!.job();
    expect((await service.forSlug('catan'))?.reviewCount).toBe(4);
  });

  it('shows nothing under 3 published reviews, without even reading the summary', async () => {
    const { service, fake } = setup();
    await addReviews('catan', WORDS.slice(0, 2));
    expect(await service.forSlug('catan')).toBeNull();
    expect(fake!.calls).toHaveLength(0);
  });

  it('answers 404 for an unknown game', async () => {
    await expect(setup().service.forSlug('no-such-game')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });
});

describe('when it is rewritten (SUM-4)', () => {
  it('waits, and a second change within the wait is one job for the same game', async () => {
    const { service, jobs } = setup();
    service.trigger('a'.repeat(24));
    service.trigger('a'.repeat(24));
    expect(jobs.map((job) => [job.key, job.delayMs])).toEqual([
      ['a'.repeat(24), 30_000],
      ['a'.repeat(24), 30_000],
    ]);
  });

  it('allows one attempt per game in 10 minutes and sets the next for when the pause ends', async () => {
    const { service, fake, jobs, advance } = setup();
    const { game } = await addReviews('catan', WORDS);
    expect(await service.rebuild(game.id)).toBe('ready');
    advance(60_000);
    expect(await service.rebuild(game.id)).toBe('waiting');
    expect(fake!.calls).toHaveLength(1);
    expect(jobs.at(-1)).toMatchObject({ key: game.id });
    expect(jobs.at(-1)!.delayMs).toBeGreaterThan(530_000);
    advance(TIMING.cooldownMs);
    expect(await service.rebuild(game.id)).toBe('ready');
  });

  it('claims an attempt once even when several servers ask at the same moment', async () => {
    const summaries = createMongoSummaryRepository(db());
    const { game } = await addReviews('catan', WORDS);
    const at = new Date(START);
    const claims = await Promise.all(
      Array.from({ length: 6 }, () => summaries.claimAttempt(game.id, at, 600_000)),
    );
    expect(claims.filter((claim) => claim.claimed)).toHaveLength(1);
  });

  it('stops at the daily limit, however many games change', async () => {
    const summaries = createMongoSummaryRepository(db());
    const taken = await Promise.all(
      Array.from({ length: 10 }, () => summaries.takeDailyCall('2026-12-17', 3)),
    );
    expect(taken.filter(Boolean)).toHaveLength(3);
    expect(await summaries.takeDailyCall('2026-12-18', 3)).toBe(true);
  });

  it('does not call the writer once the day is used up, and says so quietly', async () => {
    const { service, fake } = setup({ timing: { ...TIMING, dailyLimit: 0 } });
    const { game } = await addReviews('catan', WORDS);
    expect(await service.rebuild(game.id)).toBe('failed');
    expect(fake!.calls).toHaveLength(0);
    expect((await record(game.id))?.lastFailure).toBe('daily_limit');
  });

  it('throws away a result that finishes after a newer attempt began', async () => {
    const { service, fake, advance } = setup();
    const { game } = await addReviews('catan', WORDS);
    const hold = fake!.hold();
    const older = service.rebuild(game.id, { force: true });
    await new Promise((resolve) => setTimeout(resolve, 100));
    advance(1);
    const newer = service.rebuild(game.id, { force: true });
    await new Promise((resolve) => setTimeout(resolve, 100));
    hold.release();
    expect(await older).toBe('skipped');
    expect(await newer).toBe('ready');
  });

  it('skips an archived or unknown game', async () => {
    const { service } = setup();
    expect(await service.rebuild('b'.repeat(24))).toBe('skipped');
  });
});

describe('when the writer fails (SUM-9)', () => {
  it.each(['quota', 'down', 'refused'] as const)(
    'keeps the last good summary after "%s", saying nothing to shoppers or Sentry',
    async (kind) => {
      const { service, fake, reports } = setup();
      const { game } = await addReviews('catan', WORDS);
      await service.rebuild(game.id);
      fake!.failNext(kind);
      expect(await service.rebuild(game.id, { force: true })).toBe('failed');
      expect(await service.forSlug('catan')).not.toBeNull();
      expect((await record(game.id))?.lastFailure).toBe(kind);
      expect(reports).toHaveLength(0);
    },
  );

  it('tells a person when the service rejects the request (a wrong key, a retired model)', async () => {
    const { service, fake, reports } = setup();
    const { game } = await addReviews('catan', WORDS);
    fake!.failNext('rejected');
    expect(await service.rebuild(game.id)).toBe('failed');
    expect(reports).toMatchObject([{ context: { area: 'review-summary', code: 'rejected' } }]);
  });

  it('does nothing, and shows what is stored, when no writer is set up (SUM-10)', async () => {
    const withWriter = setup();
    const { game } = await addReviews('catan', WORDS);
    await withWriter.service.rebuild(game.id);
    const off = setup({ summarizer: null });
    expect(await off.service.rebuild(game.id)).toBe('off');
    off.service.trigger(game.id);
    expect(off.jobs).toHaveLength(0);
    expect(await off.service.forSlug('catan')).not.toBeNull();
    await expect(off.service.regenerate(game.id)).rejects.toMatchObject({
      code: 'SUMMARY_UNAVAILABLE',
    });
  });
});

describe('the team (SUM-11)', () => {
  it('hides and shows a summary, and it stays hidden through a rebuild', async () => {
    const { service } = setup();
    const { game } = await addReviews('catan', WORDS);
    await service.rebuild(game.id);
    const hidden = await service.setHidden('c'.repeat(24), game.id, true);
    expect(hidden).toMatchObject({ hidden: true, stillValid: true, productName: game.name });
    expect(await service.forSlug('catan')).toBeNull();
    await service.rebuild(game.id, { force: true });
    expect(await service.forSlug('catan')).toBeNull();
    await service.setHidden('c'.repeat(24), game.id, false);
    expect(await service.forSlug('catan')).not.toBeNull();
  });

  it('lists summaries with whether each is still valid, and regenerates on demand even inside the pause', async () => {
    const { service } = setup();
    const { game, ids } = await addReviews('catan', WORDS);
    await service.rebuild(game.id);
    await db()
      .collection('reviews')
      .updateOne({ _id: new Types.ObjectId(ids[0]) }, { $set: { status: 'rejected' } });
    const listed = await service.listForAdmin();
    expect(listed.enabled).toBe(true);
    expect(listed.items).toMatchObject([
      { productName: game.name, stillValid: false, hidden: false },
    ]);
    await addReviews('catan', [{ body: 'Another voice.' }]);
    const again = await service.regenerate(game.id);
    expect(again.outcome).toBe('ready');
    expect(again.item.stillValid).toBe(true);
  });
});
