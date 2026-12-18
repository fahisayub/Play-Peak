import { z } from 'zod';
import { GeocoderUnavailableError, type PlaceLookup } from './geocoder.port';

/** Nominatim answers `{ "error": … }` with status 200 when a spot has nothing there. */
const nothingThere = z.object({ error: z.string() });
const answer = z.object({ address: z.record(z.string(), z.unknown()) });

/** The first of these that the service filled in is the city: a town or village when it is not in a city. */
const CITY_KEYS = ['city', 'town', 'village', 'municipality', 'county', 'state_district'];
const PIN = /^[1-9]\d{5}$/;

const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value.trim() : null;

/** "560 001" is 560001. "560001;560002" or anything else is not one PIN code, so it is not used. */
const pinFrom = (value: unknown): string | null => {
  const compact = text(value)?.replace(/\s/g, '') ?? '';
  return PIN.test(compact) ? compact : null;
};

/**
 * Turns an answer in the OpenStreetMap address format into ours. Nominatim and LocationIQ both speak it, which is why
 * this sits beside the providers and not inside one. A shape we do not recognise counts as the service being unavailable.
 */
export function placeFromAnswer(body: unknown): PlaceLookup | null {
  if (nothingThere.safeParse(body).success) return null;
  const parsed = answer.safeParse(body);
  if (!parsed.success)
    throw new GeocoderUnavailableError('The map service sent an answer we do not know.');
  const address = parsed.data.address;
  const country = text(address.country_code)?.toLowerCase() ?? null;
  return {
    countryCode: country && /^[a-z]{2}$/.test(country) ? country : null,
    city: CITY_KEYS.map((key) => text(address[key])).find(Boolean) ?? null,
    state: text(address.state),
    pin: pinFrom(address.postcode),
  };
}
