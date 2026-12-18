export interface GeoPoint {
  lat: number;
  lng: number;
}

/** What a map service knows about a spot, in our words. Any part it does not know is `null`. */
export interface PlaceLookup {
  /** Two letters, lower case: `in`. */
  countryCode: string | null;
  city: string | null;
  /** The state's name as the service spells it; the caller matches it to our list. */
  state: string | null;
  /** Exactly 6 digits, or `null`. */
  pin: string | null;
}

/** The service could not answer: down, slow, blocked, too busy, or it sent something we do not understand. */
export class GeocoderUnavailableError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = 'GeocoderUnavailableError';
  }
}

/**
 * Our interface for turning a spot into an address. Only an adapter knows which service does it
 * (docs/ARCHITECTURE.md §3). The point is personal data: an adapter must not log it or put it in an error.
 */
export interface Geocoder {
  /** `null` when the service has nothing for that spot. Throws `GeocoderUnavailableError` when it cannot answer. */
  reverse(point: GeoPoint): Promise<PlaceLookup | null>;
}
