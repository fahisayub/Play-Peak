import type { TransactionHandle } from '../../platform/database/database.port';

export interface AddressFields {
  name: string;
  phone: string;
  line: string;
  city: string;
  state: string;
  pin: string;
  country: string;
}

export interface AddressRecord extends AddressFields {
  id: string;
}

/** Every call includes the owner: another person's address is simply not found (ADDR-1). */
export interface AddressRepository {
  list(userId: string): Promise<AddressRecord[]>;
  find(userId: string, id: string): Promise<AddressRecord | null>;
  count(userId: string): Promise<number>;
  create(userId: string, fields: AddressFields): Promise<AddressRecord>;
  update(userId: string, id: string, fields: Partial<AddressFields>): Promise<AddressRecord | null>;
  remove(userId: string, id: string): Promise<boolean>;
  /** Every address of this person, for closing an account (ACC-2). */
  removeAll(userId: string, tx: TransactionHandle): Promise<void>;
}
