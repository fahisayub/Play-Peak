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

export const deleteAddress = (id: string) =>
  apiRequest<{ outcome: string }>('DELETE', `/api/v1/addresses/${id}`);
