import { GeocoderUnavailableError, type Geocoder } from '../../geocoder.port';
import { placeFromAnswer } from '../../osm-address';
import { createSpacer, type Spacer } from './request-spacer';

const BASE_URL = 'https://nominatim.openstreetmap.org/reverse';
/** The public server allows one request a second for the whole application (its usage policy). */
const GAP_MS = 1100;
const MAX_WAITING = 5;
const TIMEOUT_MS = 5000;
/** Street level: the finest answer, which is the one that carries the PIN code. */
const ZOOM_STREET = '18';

export interface NominatimOptions {
  /** Names the application, as the usage policy requires. Never a person. */
  userAgent: string;
  fetchImpl?: typeof fetch;
  spacer?: Spacer;
  timeoutMs?: number;
}

/**
 * The public OpenStreetMap geocoder. Free and keyless, for light use only; before real sales it is replaced by
 * a keyed or self-hosted service, which means a new folder next to this one (Q62).
 */
export function createNominatimGeocoder(options: NominatimOptions): Geocoder {
  const {
    userAgent,
    fetchImpl = fetch,
    spacer = createSpacer({ gapMs: GAP_MS, maxWaiting: MAX_WAITING }),
    timeoutMs = TIMEOUT_MS,
  } = options;
  return {
    async reverse({ lat, lng }) {
      await spacer.wait();
      const url = new URL(BASE_URL);
      url.search = new URLSearchParams({
        format: 'jsonv2',
        lat: String(lat),
        lon: String(lng),
        zoom: ZOOM_STREET,
        addressdetails: '1',
        'accept-language': 'en',
      }).toString();
      let response: Response;
      try {
        response = await fetchImpl(url, {
          headers: { 'User-Agent': userAgent, Accept: 'application/json' },
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        // Only the kind of failure is kept: a network error's own text may quote the spot that was asked for.
        throw new GeocoderUnavailableError(
          error instanceof Error && error.name === 'TimeoutError'
            ? 'The map service timed out.'
            : 'The map service did not answer.',
        );
      }
      if (!response.ok)
        throw new GeocoderUnavailableError(`The map service said ${response.status}.`);
      const body: unknown = await response.json().catch(() => {
        throw new GeocoderUnavailableError('The map service sent something that is not JSON.');
      });
      return placeFromAnswer(body);
    },
  };
}
