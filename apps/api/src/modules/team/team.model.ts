import { Schema, type Connection, type Types } from 'mongoose';
import { USER_ROLES, type UserRole } from '@playpeak/shared';
import { registerModel } from '../../platform/database/register-model';
import { baseSchemaOptions } from '../../platform/database/schema-options';

export interface RoleChangeDoc {
  /** Empty when the change was made by the command. */
  actorId?: Types.ObjectId;
  via: 'screen' | 'command';
  targetId: Types.ObjectId;
  from: UserRole;
  to: UserRole;
}

const roleChangeSchema = new Schema<RoleChangeDoc>(
  {
    actorId: Schema.Types.ObjectId,
    via: { type: String, enum: ['screen', 'command'], required: true },
    targetId: { type: Schema.Types.ObjectId, required: true },
    from: { type: String, enum: [...USER_ROLES], required: true },
    to: { type: String, enum: [...USER_ROLES], required: true },
  },
  baseSchemaOptions,
);
roleChangeSchema.index({ createdAt: -1, _id: -1 });

export const defineRoleChangeModel = (connection: Connection) =>
  registerModel<RoleChangeDoc>(connection, {
    name: 'RoleChange',
    schema: roleChangeSchema,
    collection: 'roleChanges',
  });

/** One document that every team change writes first, so two changes at once cannot both pass the last-admin check. */
export interface TeamLockDoc {
  _id: string;
  changes: number;
}

const lockSchema = new Schema<TeamLockDoc>(
  { _id: { type: String, required: true }, changes: { type: Number, default: 0 } },
  { ...baseSchemaOptions, _id: false },
);

export const defineTeamLockModel = (connection: Connection) =>
  registerModel<TeamLockDoc>(connection, {
    name: 'TeamLock',
    schema: lockSchema,
    collection: 'locks',
  });
