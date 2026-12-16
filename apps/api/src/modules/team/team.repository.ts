import type { UserRole } from '@playpeak/shared';
import type { TransactionHandle } from '../../platform/database/database.port';

export interface RoleChange {
  id: string;
  /** Null when the change was made by the command. */
  actorId: string | null;
  via: 'screen' | 'command';
  targetId: string;
  from: UserRole;
  to: UserRole;
  createdAt: Date;
}

export type NewRoleChange = Omit<RoleChange, 'id' | 'createdAt'>;

export interface TeamRepository {
  /**
   * Writes the one shared lock document. Two team changes at once both write it, so MongoDB makes one wait and
   * run again, and the second sees the first's result before it checks that an admin remains.
   */
  lock(tx: TransactionHandle): Promise<void>;
  record(change: NewRoleChange, tx: TransactionHandle): Promise<void>;
  /** Newest first. */
  latest(limit: number): Promise<RoleChange[]>;
}
