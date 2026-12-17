import type { GeoPoint, Geocoder, PlaceLookup } from './geocoder.port';

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_SPOTS = 500;

interface CacheOptions {
  ttlMs?: number;
  maxSpots?: number;
  now?: () => number;
}

/**
 * Remembers answers for the same rounded spot, because map services ask for it (Nominatim's policy) and
 * because it spares them. It holds a spot and its city, state and PIN, never a person. A failure is not remembered.
 */
export function withCache(inner: Geocoder, options: CacheOptions = {}): Geocoder {
  const { ttlMs = DAY_MS, maxSpots = MAX_SPOTS, now = Date.now } = options;
  const kept = new Map<string, { until: number; place: PlaceLookup | null }>();
  const keyOf = ({ lat, lng }: GeoPoint) => `${lat},${lng}`;
  return {
    async reverse(point) {
      const key = keyOf(point);
      const hit = kept.get(key);
      if (hit && hit.until > now()) return hit.place;
      const place = await inner.reverse(point);
      if (kept.size >= maxSpots) kept.delete(kept.keys().next().value as string);
      kept.set(key, { until: now() + ttlMs, place });
      return place;
    },
  };
}
