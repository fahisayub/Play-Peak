import type { Identity, IdentityProvider } from '../../platform/auth/identity.port';
import { AppError } from '../../platform/http/app-error';

export interface CustomerView {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  disabled: boolean;
}

export interface CustomerService {
  list(query: {
    q?: string;
    cursor?: string;
    limit: number;
  }): Promise<{ items: CustomerView[]; nextCursor: string | null }>;
  setDisabled(adminId: string, id: string, disabled: boolean): Promise<CustomerView>;
}

const toView = (person: Identity): CustomerView => ({
  id: person.id,
  name: person.name,
  email: person.email,
  createdAt: person.createdAt.toISOString(),
  disabled: person.disabled,
});

/** Who the shop's customers are, and the one thing an admin may do to them: disable or enable (ADM-5). */
export function createCustomerService(identity: IdentityProvider): CustomerService {
  return {
    async list(query) {
      const { users, nextCursor } = await identity.listUsers(query);
      return { items: users.map(toView), nextCursor };
    },

    async setDisabled(adminId, id, disabled) {
      if (id === adminId)
        throw new AppError('INVALID_STATE', 'You cannot disable your own account.');
      const person = await identity.getUser(id);
      if (!person) throw new AppError('NOT_FOUND', 'We could not find that customer.');
      // Disabling also ends their sessions, so it takes effect at once (ADM-5).
      await identity.setDisabled(id, disabled);
      return toView({ ...person, disabled });
    },
  };
}
