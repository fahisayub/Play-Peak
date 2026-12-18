import type { Logger } from '../logging/logger.port';
import { GeocoderUnavailableError, type Geocoder } from './geocoder.port';

export interface NamedGeocoder {
  /** Shown in the log so the owner can see which service failed. */
  name: string;
  geocoder: Geocoder;
}

/**
 * Tries the services in order. "Nothing there" is an answer and is returned as it is; only a service that cannot
 * answer hands over to the next, and each such failure is logged with the service's name and the reason. The log
 * never holds the spot, the key or the address (the reasons are fixed sentences or a status number).
 */
export function withFallback(services: NamedGeocoder[], logger: Logger): Geocoder {
  return {
    async reverse(point) {
      for (const { name, geocoder } of services) {
        try {
          return await geocoder.reverse(point);
        } catch (error) {
          if (!(error instanceof GeocoderUnavailableError)) throw error;
          logger.warn('Location lookup failed', { provider: name, reason: error.message });
        }
      }
      throw new GeocoderUnavailableError('No map service could answer.');
    },
  };
}
