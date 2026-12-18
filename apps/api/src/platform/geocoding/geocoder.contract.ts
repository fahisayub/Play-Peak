import { describe, expect, it } from 'vitest';
import type { GeoPoint, Geocoder } from './geocoder.port';

export interface ContractSpots {
  /** A spot the adapter knows, and the city it must answer with. */
  found: { point: GeoPoint; city: string };
  /** A spot with nothing there. */
  empty: GeoPoint;
}

const KEYS = ['city', 'countryCode', 'pin', 'state'];

/** Every Geocoder adapter must pass this suite (docs/RULES.md §5). */
export function geocoderContract(name: string, create: () => Geocoder, spots: ContractSpots): void {
  describe(`Geocoder contract: ${name}`, () => {
    it('answers a known spot in our shape and nothing else', async () => {
      const place = await create().reverse(spots.found.point);
      expect(Object.keys(place ?? {}).sort()).toEqual(KEYS);
      expect(place?.city).toBe(spots.found.city);
      expect(place?.pin ?? '000000').toMatch(/^\d{6}$/);
      expect(place?.countryCode ?? 'xx').toMatch(/^[a-z]{2}$/);
    });

    it('answers null for a spot with nothing there', async () => {
      expect(await create().reverse(spots.empty)).toBeNull();
    });

    it('copes with several questions at once', async () => {
      const geocoder = create();
      const answers = await Promise.all([
        geocoder.reverse(spots.found.point),
        geocoder.reverse(spots.empty),
        geocoder.reverse(spots.found.point),
      ]);
      expect(answers.map((a) => a?.city ?? null)).toEqual([
        spots.found.city,
        null,
        spots.found.city,
      ]);
    });
  });
}
