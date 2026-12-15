import { ADDRESSES_PER_USER } from '@playpeak/shared';
import { AppError } from '../../platform/http/app-error';
import type { AddressFields, AddressRecord, AddressRepository } from './address.repository';

export interface AddressService {
  list(userId: string): Promise<AddressRecord[]>;
  create(userId: string, fields: AddressFields): Promise<AddressRecord>;
  update(userId: string, id: string, fields: Partial<AddressFields>): Promise<AddressRecord>;
  remove(userId: string, id: string): Promise<void>;
}

const notFound = () => new AppError('NOT_FOUND', "We couldn't find that address.");

export function createAddressService(addresses: AddressRepository): AddressService {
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
  };
}
