import { z } from 'zod';
import { INDIAN_STATES } from '../indian-states';

/** Version 1 delivers in India only. A rough box round the country: it spares the map service obvious misses. */
export const INDIA_BOUNDS = { south: 6, north: 38, west: 68, east: 98 } as const;

/** Four decimals is about 11 metres: enough to find the street's PIN code, too little to find a doorstep. */
export const LOCATION_DECIMALS = 4;

const round = (value: number): number => Number(value.toFixed(LOCATION_DECIMALS));

/** Where the device says it is. Rounded here so nothing finer than the lookup needs is ever held. */
export const locateAddressBody = z.object({
  lat: z.number({ error: 'Send a latitude.' }).min(-90).max(90).transform(round),
  lng: z.number({ error: 'Send a longitude.' }).min(-180).max(180).transform(round),
});

export type LocateAddressBody = z.infer<typeof locateAddressBody>;

/** What the lookup found. `null` means "the map did not say"; at least one of the three is text. */
export const locatedAddress = z.object({
  city: z.string().nullable(),
  state: z.enum(INDIAN_STATES).nullable(),
  pin: z
    .string()
    .regex(/^[1-9]\d{5}$/)
    .nullable(),
});

export type LocatedAddress = z.infer<typeof locatedAddress>;

export const isInIndiaBox = ({ lat, lng }: LocateAddressBody): boolean =>
  lat >= INDIA_BOUNDS.south &&
  lat <= INDIA_BOUNDS.north &&
  lng >= INDIA_BOUNDS.west &&
  lng <= INDIA_BOUNDS.east;
