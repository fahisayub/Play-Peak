import type { LocatedAddress } from '@playpeak/shared';
import { apiRequest } from '@/lib/api/browser-request';
import type { AddressData } from './address-types';

export interface AddressInput {
  name: string;
  phone: string;
  line: string;
  city: string;
  state: string;
  pin: string;
}

export const addAddress = (input: AddressInput) =>
  apiRequest<AddressData>('POST', '/api/v1/addresses', input);

export const changeAddress = (id: string, input: AddressInput) =>
  apiRequest<AddressData>('PATCH', `/api/v1/addresses/${id}`, input);

/** City, state and PIN code for a device position. A POST so the position is in the body, not in a web address. */
export const locateAddress = (point: { lat: number; lng: number }) =>
  apiRequest<LocatedAddress>('POST', '/api/v1/addresses/locate', point);

export const deleteAddress = (id: string) =>
  apiRequest<{ outcome: string }>('DELETE', `/api/v1/addresses/${id}`);
