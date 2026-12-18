import { z } from 'zod';
import { DEFAULT_COUNTRY, TEXT_LIMITS } from '../limits';
import { INDIAN_STATES } from '../indian-states';
import { text } from './common';

/** Entered as 10 digits, stored with the country code (docs/DATA-MODEL.md §2). */
const phone = z
  .string({ error: 'Enter a 10-digit phone number.' })
  .transform((value) => value.replace(/[\s-]/g, '').replace(/^\+91/, ''))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit phone number.'))
  .transform((digits) => `+91${digits}`);

const addressFields = {
  name: text(TEXT_LIMITS.addressName, { label: 'The name' }),
  phone,
  line: text(TEXT_LIMITS.addressLine, { label: 'The address' }),
  city: text(TEXT_LIMITS.city, { label: 'The city' }),
  state: z.enum(INDIAN_STATES, { error: 'Choose a state.' }),
  pin: z
    .string({ error: 'Enter a 6-digit PIN.' })
    .trim()
    .regex(/^[1-9]\d{5}$/, 'Enter a 6-digit PIN.'),
  country: z.literal(DEFAULT_COUNTRY).default(DEFAULT_COUNTRY),
};

export const createAddressBody = z.object(addressFields);
export const updateAddressBody = z.object(addressFields).partial();

export type CreateAddressBody = z.infer<typeof createAddressBody>;
