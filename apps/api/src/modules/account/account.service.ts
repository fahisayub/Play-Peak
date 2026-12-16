import type { UserRole } from '@playpeak/shared';
import type { IdentityProvider } from '../../platform/auth/identity.port';
import type { Database } from '../../platform/database';
import type { TransactionHandle } from '../../platform/database/database.port';
import { AppError } from '../../platform/http/app-error';

export interface AccountServiceDeps {
  identity: Pick<IdentityProvider, 'verifyPassword' | 'anonymise' | 'countAdmins'>;
  database: Database;
  /** Each removes one kind of the person's own data inside the transaction. Orders and payments are not among them. */
  removers: ((userId: string, tx: TransactionHandle) => Promise<void>)[];
}

export interface AccountService {
  close(user: { id: string; role: UserRole }, password: string): Promise<{ outcome: 'closed' }>;
}

/**
 * Closing an account (ACC-2). The order is deliberate so running it again finishes an interrupted close: first the
 * person's own data goes in one transaction (reviews and the ratings they counted in, cart, addresses), then the
 * account is anonymised, which also ends every session. Orders and payments are kept for the shop's records.
 */
export function createAccountService({
  identity,
  database,
  removers,
}: AccountServiceDeps): AccountService {
  return {
    async close(user, password) {
      if (!(await identity.verifyPassword(user.id, password))) {
        const message = 'That password is not right.';
        throw new AppError('VALIDATION_ERROR', message, { password: message });
      }
      if (user.role === 'admin' && (await identity.countAdmins()) <= 1) {
        throw new AppError(
          'INVALID_STATE',
          'This is the last admin account, so it cannot be closed.',
        );
      }
      await database.runInTransaction(async (tx) => {
        for (const remove of removers) await remove(user.id, tx);
      });
      await identity.anonymise(user.id);
      return { outcome: 'closed' };
    },
  };
}
