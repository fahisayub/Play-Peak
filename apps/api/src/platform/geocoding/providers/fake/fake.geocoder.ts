import {
  GeocoderUnavailableError,
  type GeoPoint,
  type Geocoder,
  type PlaceLookup,
} from '../../geocoder.port';

interface KnownPlace {
  at: GeoPoint;
  place: PlaceLookup;
}

const NEAR_DEGREES = 0.5;

/** A few made-up answers, spelled the way a real service might, so tests and the demo behave the same every time. */
const PLACES: KnownPlace[] = [
  {
    at: { lat: 12.97, lng: 77.59 },
    place: { countryCode: 'in', city: 'Bengaluru', state: 'Karnataka', pin: '560001' },
  },
  {
    at: { lat: 28.61, lng: 77.23 },
    place: { countryCode: 'in', city: 'New Delhi', state: 'NCT of Delhi', pin: '110003' },
  },
  // A place the map knows but has no PIN code for.
  {
    at: { lat: 9.93, lng: 76.27 },
    place: { countryCode: 'in', city: 'Kochi', state: 'Kerala', pin: null },
  },
  // Inside our rough box for India, but in Nepal.
  {
    at: { lat: 27.7, lng: 85.3 },
    place: { countryCode: 'np', city: 'Kathmandu', state: 'Bagmati', pin: null },
  },
];

export interface FakeGeocoder extends Geocoder {
  /** Every spot asked about, so a test can see whether the service was called at all. */
  asked: GeoPoint[];
  /** Makes the next question fail the way a service that is down does. */
  breakNext(): void;
}

const near = (a: GeoPoint, b: GeoPoint) =>
  Math.abs(a.lat - b.lat) < NEAR_DEGREES && Math.abs(a.lng - b.lng) < NEAR_DEGREES;

/** Used by tests and, when `GEOCODING_PROVIDER=fake`, by development. Refused in production. */
export function createFakeGeocoder(): FakeGeocoder {
  const asked: GeoPoint[] = [];
  let broken = false;
  return {
    asked,
    breakNext: () => void (broken = true),
    async reverse(point) {
      asked.push(point);
      if (broken) {
        broken = false;
        throw new GeocoderUnavailableError('The fake map service was told to fail.');
      }
      return PLACES.find((known) => near(known.at, point))?.place ?? null;
    },
  };
}
