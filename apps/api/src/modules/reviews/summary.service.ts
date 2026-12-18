import { SUMMARY, type ReviewSummaryView } from '@playpeak/shared';
import { SummarizerError, type ReviewSummarizer } from '../../platform/ai/summarizer.port';
import { AppError } from '../../platform/http/app-error';
import type { Logger } from '../../platform/logging/logger.port';
import type { ProductRepository } from '../products';
import type { ReviewRepository } from './review.repository';
import { sourceKey, toSummaryInput, writeSummary } from './summary.build';
import { toAdminSummaryView, toSummaryView, type AdminSummaryView } from './summary.presenter';
import type { SummaryContent, SummaryRecord, SummaryRepository } from './summary.repository';
import type { Scheduler } from './summary.scheduler';

export interface SummaryTiming {
  /** After a change, wait this long so a batch of approvals makes one call (Q88). */
  waitMs: number;
  /** At most one attempt per product in this time. */
  cooldownMs: number;
  /** At most this many calls to the writer in a UTC day. */
  dailyLimit: number;
}

export const SUMMARY_TIMING: SummaryTiming = {
  waitMs: 30_000,
  cooldownMs: 10 * 60_000,
  dailyLimit: 100,
};

export type RebuildOutcome = 'ready' | 'none' | 'failed' | 'waiting' | 'skipped' | 'off';

export interface SummaryServiceDeps {
  summaries: SummaryRepository;
  reviews: ReviewRepository;
  products: Pick<ProductRepository, 'findBySlug' | 'findStockByIds'>;
  /** `null` when no writer is set up: nothing is written, what is stored is still shown. */
  summarizer: ReviewSummarizer | null;
  scheduler: Scheduler;
  now: () => Date;
  logger: Logger;
  report: (error: unknown, context: Record<string, string>) => void;
  timing?: SummaryTiming;
}

export interface SummaryService {
  /** For the product page. Never calls the writer: it reads what is stored (SUM-3). */
  forSlug(slug: string): Promise<ReviewSummaryView | null>;
  /** Says the published reviews of a product changed. The summary is rebuilt after a short wait. */
  trigger(productId: string, delayMs?: number): void;
  rebuild(productId: string, options?: { force?: boolean }): Promise<RebuildOutcome>;
  listForAdmin(): Promise<{ enabled: boolean; items: AdminSummaryView[] }>;
  setHidden(adminId: string, productId: string, hidden: boolean): Promise<AdminSummaryView>;
  regenerate(productId: string): Promise<{ outcome: RebuildOutcome; item: AdminSummaryView }>;
}

const dayOf = (at: Date) => at.toISOString().slice(0, 10);
const NEEDS_A_PERSON = new Set(['rejected', 'shape']);

class Summaries implements SummaryService {
  private readonly timing: SummaryTiming;

  constructor(private readonly deps: SummaryServiceDeps) {
    this.timing = deps.timing ?? SUMMARY_TIMING;
  }

  trigger(productId: string, delayMs = this.timing.waitMs) {
    if (!this.deps.summarizer) return;
    this.deps.scheduler.schedule(
      productId,
      delayMs,
      async () => void (await this.rebuild(productId)),
    );
  }

  /** True while every review the summary used is still published and unchanged (SUM-5). */
  private async stillValid(contents: SummaryContent[]): Promise<boolean[]> {
    const ids = contents.flatMap((content) =>
      content.sources.map((key) => key.split(':')[0] ?? ''),
    );
    const live = ids.length
      ? await this.deps.reviews.stillPublished(ids)
      : new Map<string, number>();
    return contents.map((content) =>
      content.sources.every((key) => {
        const [id = '', version = ''] = key.split(':');
        return live.get(id) === Number(version);
      }),
    );
  }

  /** The safety net for a lost timer: out of date and the pause is over, so start a rebuild now. */
  private catchUp(productId: string, record: SummaryRecord | null, ratingCount: number) {
    const stale = !record?.content || record.content.ratingCount !== ratingCount;
    const last = record?.lastAttemptAt?.getTime();
    const resting = last !== undefined && this.deps.now().getTime() - last < this.timing.cooldownMs;
    if (stale && !resting) this.trigger(productId, 0);
  }

  async forSlug(slug: string) {
    const product = await this.deps.products.findBySlug(slug);
    if (!product) throw new AppError('NOT_FOUND', 'We could not find that game.');
    if (product.ratingCount < SUMMARY.minReviews) return null;
    const record = await this.deps.summaries.find(product.id);
    this.catchUp(product.id, record, product.ratingCount);
    if (!record?.content || record.hidden) return null;
    const [valid] = await this.stillValid([record.content]);
    return valid ? toSummaryView(record.content) : null;
  }

  async rebuild(productId: string, options: { force?: boolean } = {}): Promise<RebuildOutcome> {
    const { summarizer, summaries, products, now } = this.deps;
    if (!summarizer) return 'off';
    const [product] = await products.findStockByIds([productId]);
    if (!product || product.archived) return 'skipped';
    const at = now();
    const claim = await summaries.claimAttempt(
      productId,
      at,
      options.force ? 0 : this.timing.cooldownMs,
    );
    if (!claim.claimed) {
      this.trigger(productId, claim.retryAfterMs + 1000);
      return 'waiting';
    }
    return this.write(summarizer, { id: productId, name: product.name }, at);
  }

  private async write(
    writer: ReviewSummarizer,
    product: { id: string; name: string },
    at: Date,
  ): Promise<RebuildOutcome> {
    const { summaries, reviews } = this.deps;
    const window = await reviews.listForSummary(product.id, SUMMARY.maxReviewsSent);
    if (window.length < SUMMARY.minReviews) {
      await summaries.clearContent(product.id, at);
      return 'none';
    }
    if (!(await summaries.takeDailyCall(dayOf(at), this.timing.dailyLimit)))
      return this.failed(product.id, 'daily_limit');
    let written;
    try {
      written = await writeSummary(writer, {
        productName: product.name,
        reviews: window.map(toSummaryInput),
      });
    } catch (error) {
      return this.failed(product.id, error);
    }
    if (!written.summary) {
      await summaries.clearContent(product.id, at);
      return 'none';
    }
    const { total } = await reviews.listPublished(product.id, { page: 1, pageSize: 1 });
    const saved = await summaries.saveContent(
      product.id,
      {
        ...written.summary,
        reviewCount: window.length,
        ratingCount: total,
        sources: window.map(sourceKey),
        model: written.model,
        generatedAt: at,
      },
      at,
    );
    return saved ? 'ready' : 'skipped';
  }

  /** Failures are quiet for the shopper. A person is told only when something needs fixing (SUM-9). */
  private async failed(productId: string, cause: unknown): Promise<RebuildOutcome> {
    const code =
      cause instanceof SummarizerError ? cause.kind : typeof cause === 'string' ? cause : 'down';
    await this.deps.summaries.recordFailure(productId, code);
    this.deps.logger.warn('Review summary failed', { productId, code });
    if (NEEDS_A_PERSON.has(code)) this.deps.report(cause, { area: 'review-summary', code });
    return 'failed';
  }

  private async adminItems(records: SummaryRecord[]): Promise<AdminSummaryView[]> {
    const found = await this.deps.products.findStockByIds(
      records.map((record) => record.productId),
    );
    const names = new Map(found.map((product) => [product.id, product.name]));
    const contents = records.flatMap((record) => (record.content ? [record.content] : []));
    const validity = await this.stillValid(contents);
    return records.map((record) => {
      const index = record.content ? contents.indexOf(record.content) : -1;
      const valid = index < 0 ? false : (validity[index] ?? false);
      return toAdminSummaryView(record, names.get(record.productId) ?? 'A deleted game', valid);
    });
  }

  async listForAdmin() {
    const records = await this.deps.summaries.listForAdmin();
    return { enabled: this.deps.summarizer !== null, items: await this.adminItems(records) };
  }

  private async itemFor(productId: string): Promise<AdminSummaryView> {
    const record = await this.deps.summaries.find(productId);
    if (!record) throw new AppError('NOT_FOUND', 'There is no summary record for that game.');
    const [item] = await this.adminItems([record]);
    return item as AdminSummaryView;
  }

  async setHidden(adminId: string, productId: string, hidden: boolean) {
    const [product] = await this.deps.products.findStockByIds([productId]);
    if (!product) throw new AppError('NOT_FOUND', 'We could not find that game.');
    await this.deps.summaries.setHidden(productId, hidden, { adminId, at: this.deps.now() });
    return this.itemFor(productId);
  }

  async regenerate(productId: string) {
    if (!this.deps.summarizer)
      throw new AppError(
        'SUMMARY_UNAVAILABLE',
        'Summaries are switched off: no AI service is set up.',
      );
    const outcome = await this.rebuild(productId, { force: true });
    if (outcome === 'skipped') throw new AppError('NOT_FOUND', 'We could not find that game.');
    return { outcome, item: await this.itemFor(productId) };
  }
}

/** A class, so each method is its own function under the 50-line limit (docs/RULES.md §2). */
export const createSummaryService = (deps: SummaryServiceDeps): SummaryService =>
  new Summaries(deps);
