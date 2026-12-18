import { GeocoderUnavailableError, type Geocoder } from '../../geocoder.port';
import { placeFromAnswer } from '../../osm-address';

/** Their US endpoint; they have no Asia one. A request is one short call, so the distance does not matter much. */
const BASE_URL = 'https://us1.locationiq.com/v1/reverse';
const TIMEOUT_MS = 5000;

export interface LocationIqOptions {
  /** The account's access token. A secret: it goes in the request and nowhere else, never into a log or an error. */
  apiKey: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  baseUrl?: string;
}

/**
 * LocationIQ, a keyed service whose answers follow the OpenStreetMap address format (spec 009). The free plan allows
 * 5,000 requests a day, 2 a second, with a credit to LocationIQ shown to the shopper.
 */
export function createLocationIqGeocoder(options: LocationIqOptions): Geocoder {
  const { apiKey, fetchImpl = fetch, timeoutMs = TIMEOUT_MS, baseUrl = BASE_URL } = options;
  return {
    async reverse({ lat, lng }) {
      const url = new URL(baseUrl);
      url.search = new URLSearchParams({
        key: apiKey,
        lat: String(lat),
        lon: String(lng),
        format: 'json',
        addressdetails: '1',
        // A town or locality stands in when there is no city, so a place is never left without a name.
        normalizecity: '1',
        'accept-language': 'en',
      }).toString();
      let response: Response;
      try {
        response = await fetchImpl(url, {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        // Only the kind of failure is kept: the text of a network error may quote the address, key and spot.
        throw new GeocoderUnavailableError(
          error instanceof Error && error.name === 'TimeoutError'
            ? 'LocationIQ timed out.'
            : 'LocationIQ did not answer.',
        );
      }
      // 404 is how LocationIQ says a spot has nothing there (the sea, a desert). It is an answer, not a failure.
      if (response.status === 404) return null;
      if (!response.ok) throw new GeocoderUnavailableError(`LocationIQ said ${response.status}.`);
      const body: unknown = await response.json().catch(() => {
        throw new GeocoderUnavailableError('LocationIQ sent something that is not JSON.');
      });
      return placeFromAnswer(body);
    },
  };
}
