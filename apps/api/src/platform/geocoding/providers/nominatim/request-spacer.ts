import { GeocoderUnavailableError } from '../../geocoder.port';

export interface Spacer {
  /** Resolves when it is this caller's turn. Throws when too many are already waiting. */
  wait(): Promise<void>;
}

interface SpacerOptions {
  gapMs: number;
  maxWaiting: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/**
 * Lets one call through per gap for the whole shop, as the public Nominatim policy requires, and turns away
 * callers beyond `maxWaiting` so a rush becomes a calm "not available" instead of a long queue.
 */
export function createSpacer({
  gapMs,
  maxWaiting,
  now = Date.now,
  sleep = defaultSleep,
}: SpacerOptions): Spacer {
  let nextFree = 0;
  let waiting = 0;
  return {
    async wait() {
      if (waiting >= maxWaiting)
        throw new GeocoderUnavailableError('Too many lookups are waiting.');
      const current = now();
      const start = Math.max(current, nextFree);
      nextFree = start + gapMs;
      if (start === current) return;
      waiting += 1;
      try {
        await sleep(start - current);
      } finally {
        waiting -= 1;
      }
    },
  };
}
