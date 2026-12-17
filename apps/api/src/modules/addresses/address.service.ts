import { ADDRESSES_PER_USER, type LocateAddressBody, type LocatedAddress } from '@playpeak/shared';
import type { Geocoder } from '../../platform/geocoding/geocoder.port';
import { AppError } from '../../platform/http/app-error';
import { locateAddress } from './address-location';
import type { AddressFields, AddressRecord, AddressRepository } from './address.repository';

export interface AddressService {
  list(userId: string): Promise<AddressRecord[]>;
  create(userId: string, fields: AddressFields): Promise<AddressRecord>;
  update(userId: string, id: string, fields: Partial<AddressFields>): Promise<AddressRecord>;
  remove(userId: string, id: string): Promise<void>;
  /** City, state and PIN code for a device position. Nothing is saved. */
  locate(point: LocateAddressBody): Promise<LocatedAddress>;
}

const notFound = () => new AppError('NOT_FOUND', "We couldn't find that address.");

export function createAddressService(
  addresses: AddressRepository,
  geocoder: Geocoder,
): AddressService {
  return {
    list: (userId) => addresses.list(userId),

    async create(userId, fields) {
      if ((await addresses.count(userId)) >= ADDRESSES_PER_USER) {
        throw new AppError(
          'LIMIT_REACHED',
          `You can save up to ${ADDRESSES_PER_USER} addresses. Delete one to add another.`,
        );
      }
      return addresses.create(userId, fields);
    },

    async update(userId, id, fields) {
      const updated = await addresses.update(userId, id, fields);
      if (!updated) throw notFound();
      return updated;
    },

    async remove(userId, id) {
      if (!(await addresses.remove(userId, id))) throw notFound();
    },

    locate: (point) => locateAddress(geocoder, point),
  };
}
