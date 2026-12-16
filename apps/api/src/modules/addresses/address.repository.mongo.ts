import { Types, type Connection } from 'mongoose';
import { sessionOf } from '../../platform/database/mongo-database';
import { defineAddressModel, type AddressDoc } from './address.model';
import type { AddressRecord, AddressRepository } from './address.repository';

type Row = AddressDoc & { _id: Types.ObjectId };

const toRecord = (doc: Row): AddressRecord => ({
  id: String(doc._id),
  name: doc.name,
  phone: doc.phone,
  line: doc.line,
  city: doc.city,
  state: doc.state,
  pin: doc.pin,
  country: doc.country,
});

export function createMongoAddressRepository(connection: Connection): AddressRepository {
  const Address = defineAddressModel(connection);
  const owned = (userId: string, id: string) => ({
    _id: new Types.ObjectId(id),
    userId: new Types.ObjectId(userId),
  });

  return {
    async list(userId) {
      const docs = await Address.find({ userId: new Types.ObjectId(userId) })
        .sort({ createdAt: 1, _id: 1 })
        .lean()
        .exec();
      return docs.map((doc) => toRecord(doc as Row));
    },

    async find(userId, id) {
      const doc = await Address.findOne(owned(userId, id)).lean().exec();
      return doc ? toRecord(doc as Row) : null;
    },

    count: (userId) => Address.countDocuments({ userId: new Types.ObjectId(userId) }).exec(),

    async create(userId, fields) {
      const doc = await Address.create({ ...fields, userId: new Types.ObjectId(userId) });
      return toRecord(doc.toObject() as Row);
    },

    async update(userId, id, fields) {
      const doc = await Address.findOneAndUpdate(
        owned(userId, id),
        { $set: fields },
        { returnDocument: 'after', runValidators: true, lean: true },
      ).exec();
      return doc ? toRecord(doc as Row) : null;
    },

    async removeAll(userId, tx) {
      await Address.deleteMany(
        { userId: new Types.ObjectId(userId) },
        { session: sessionOf(tx) },
      ).exec();
    },

    async remove(userId, id) {
      return (await Address.deleteOne(owned(userId, id)).exec()).deletedCount === 1;
    },
  };
}
