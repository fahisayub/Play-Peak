import { SummarizerError, type ReviewSummarizer } from './summarizer.port';

export interface FallbackOptions {
  /** Called when a writer fails and the next one is about to be tried. Never given review text. */
  onFallback?: (failure: SummarizerError, next: number) => void;
}

/**
 * Tries each writer in order and returns the first answer. Any failure moves on, because another model
 * or service may well succeed where one was full, retired or blocked. When every writer fails, the last
 * failure is thrown, in our own error type. A chain of one is the writer itself.
 */
export function withFallback(
  writers: ReviewSummarizer[],
  options: FallbackOptions = {},
): ReviewSummarizer {
  if (writers.length === 0) throw new Error('A summary writer chain needs at least one writer.');
  return {
    async summarize(input) {
      let last: SummarizerError | null = null;
      for (const [index, writer] of writers.entries()) {
        if (last) options.onFallback?.(last, index);
        try {
          return await writer.summarize(input);
        } catch (error) {
          last =
            error instanceof SummarizerError ? error : new SummarizerError('down', 'Unexpected.');
        }
      }
      throw last as SummarizerError;
    },
  };
}
