import { Types, type Connection } from 'mongoose';
import type { TransactionHandle } from '../../platform/database/database.port';
import { sessionOf } from '../../platform/database/mongo-database';
import { defineRoleChangeModel, defineTeamLockModel, type RoleChangeDoc } from './team.model';
import type { NewRoleChange, RoleChange, TeamRepository } from './team.repository';

const LOCK_ID = 'team';
type Row = RoleChangeDoc & { _id: Types.ObjectId; createdAt: Date };

const toRecord = (doc: Row): RoleChange => ({
  id: String(doc._id),
  actorId: doc.actorId ? String(doc.actorId) : null,
  via: doc.via,
  targetId: String(doc.targetId),
  from: doc.from,
  to: doc.to,
  createdAt: doc.createdAt,
});

export function createMongoTeamRepository(connection: Connection): TeamRepository {
  const RoleChangeModel = defineRoleChangeModel(connection);
  const Lock = defineTeamLockModel(connection);
  return {
    async lock(tx: TransactionHandle) {
      await Lock.updateOne(
        { _id: LOCK_ID },
        { $inc: { changes: 1 } },
        { upsert: true, session: sessionOf(tx) },
      );
    },
    async record(change: NewRoleChange, tx: TransactionHandle) {
      await RoleChangeModel.create(
        [
          {
            ...(change.actorId ? { actorId: new Types.ObjectId(change.actorId) } : {}),
            via: change.via,
            targetId: new Types.ObjectId(change.targetId),
            from: change.from,
            to: change.to,
          },
        ],
        { session: sessionOf(tx) },
      );
    },
    async latest(limit: number) {
      const docs = await RoleChangeModel.find()
        .sort({ createdAt: -1, _id: -1 })
        .limit(limit)
        .lean()
        .exec();
      return docs.map((doc) => toRecord(doc as unknown as Row));
    },
  };
}
