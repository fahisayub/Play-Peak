import {
  isInIndiaBox,
  matchIndianState,
  type LocateAddressBody,
  type LocatedAddress,
} from '@playpeak/shared';
import { AppError } from '../../platform/http/app-error';
import {
  GeocoderUnavailableError,
  type Geocoder,
  type PlaceLookup,
} from '../../platform/geocoding/geocoder.port';

const INDIA = 'in';

const outsideIndia = () =>
  new AppError('VALIDATION_ERROR', 'Use my location works only for places in India.');

/** Asks the map service, turning "it cannot answer" into the calm message the shopper sees. */
const ask = (geocoder: Geocoder, point: LocateAddressBody): Promise<PlaceLookup | null> =>
  geocoder.reverse(point).catch((error: unknown) => {
    if (!(error instanceof GeocoderUnavailableError)) throw error;
    throw new AppError(
      'LOOKUP_UNAVAILABLE',
      "Location lookup isn't available right now. Please type your city and PIN code.",
    );
  });

/** What the form can use from the service's answer, or the reason there is nothing to use. */
function usable(place: PlaceLookup | null): LocatedAddress {
  if (place?.countryCode && place.countryCode !== INDIA) throw outsideIndia();
  const found: LocatedAddress = {
    city: place?.city ?? null,
    state: matchIndianState(place?.state),
    pin: place?.pin ?? null,
  };
  if (Object.values(found).every((part) => part === null)) {
    throw new AppError(
      'NOT_FOUND',
      'We could not find an address for this spot. Please type your city and PIN code.',
    );
  }
  return found;
}

/**
 * Turns a device position into the city, state and PIN code for the address form (spec 002). The position is
 * personal data: it is used for this one question and then dropped, never stored or logged.
 */
export async function locateAddress(
  geocoder: Geocoder,
  point: LocateAddressBody,
): Promise<LocatedAddress> {
  // Outside India there is nothing to fill in, so the map service is not even asked.
  if (!isInIndiaBox(point)) throw outsideIndia();
  return usable(await ask(geocoder, point));
}
