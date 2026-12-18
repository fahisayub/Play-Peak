import { STAFF_ROLES, type UserRole } from '@playpeak/shared';
import type { Identity, IdentityProvider } from '../../platform/auth/identity.port';
import type { Database } from '../../platform/database';
import { AppError } from '../../platform/http/app-error';
import type { RoleChange, TeamRepository } from './team.repository';

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface RoleChangeView {
  id: string;
  /** Null when the command made the change. */
  actor: { id: string; name: string } | null;
  via: 'screen' | 'command';
  target: { id: string; name: string };
  from: UserRole;
  to: UserRole;
  at: string;
}

export interface Assignment {
  /** The admin making the change, or null for the command. */
  actorId: string | null;
  via: 'screen' | 'command';
  targetId: string;
  role: UserRole;
}

export interface TeamService {
  list(query: {
    cursor?: string;
    limit: number;
  }): Promise<{ items: TeamMember[]; nextCursor: string | null }>;
  /** Gives an existing account a staff role, found by its email. */
  add(
    actorId: string | null,
    input: { email: string; role: UserRole },
    via?: 'screen' | 'command',
  ): Promise<TeamMember>;
  assign(change: Assignment): Promise<TeamMember>;
  changes(limit: number): Promise<RoleChangeView[]>;
}

export interface TeamServiceDeps {
  identity: IdentityProvider;
  database: Database;
  repository: TeamRepository;
}

const toMember = (person: Identity): TeamMember => ({
  id: person.id,
  name: person.name,
  email: person.email,
  role: person.role,
  createdAt: person.createdAt.toISOString(),
});

async function assignRole(
  { identity, database, repository }: TeamServiceDeps,
  { actorId, via, targetId, role }: Assignment,
): Promise<TeamMember> {
  if (actorId && actorId === targetId)
    throw new AppError('INVALID_STATE', 'Ask another admin to change your role.');
  return database.runInTransaction(async (tx) => {
    await repository.lock(tx);
    const person = await identity.getUser(targetId);
    if (!person) throw new AppError('NOT_FOUND', 'We could not find that person.');
    if (person.role === role) return toMember(person);
    if (role !== 'shopper' && (person.disabled || person.closedAt))
      throw new AppError('INVALID_STATE', "That account can't be added.");
    if (person.role === 'admin') {
      const otherAdmins = (await identity.countAdmins()) - (person.disabled ? 0 : 1);
      if (otherAdmins < 1)
        throw new AppError(
          'INVALID_STATE',
          'The shop needs at least one admin. Make someone else an admin first.',
        );
    }
    await identity.setRole(targetId, role, tx);
    await repository.record({ actorId, via, targetId, from: person.role, to: role }, tx);
    return toMember({ ...person, role });
  });
}

/** The changes with the names of both people, read with one lookup. */
async function describeChanges(
  identity: IdentityProvider,
  rows: RoleChange[],
): Promise<RoleChangeView[]> {
  const ids = [
    ...new Set(rows.flatMap((row) => [row.targetId, ...(row.actorId ? [row.actorId] : [])])),
  ];
  const people = new Map((await identity.getUsersByIds(ids)).map((person) => [person.id, person]));
  const named = (id: string) => ({ id, name: people.get(id)?.name ?? 'Unknown' });
  return rows.map((row) => ({
    id: row.id,
    actor: row.actorId ? named(row.actorId) : null,
    via: row.via,
    target: named(row.targetId),
    from: row.from,
    to: row.to,
    at: row.createdAt.toISOString(),
  }));
}

/**
 * Who is on the team and what role each person has (docs/specs/001). Every change runs in one transaction that holds the
 * team lock, so the shop can never be left without an admin and every change leaves a record.
 */
export function createTeamService(deps: TeamServiceDeps): TeamService {
  const { identity, repository } = deps;
  const assign = (change: Assignment) => assignRole(deps, change);
  return {
    async list(query) {
      const { users, nextCursor } = await identity.listUsers({ ...query, roles: STAFF_ROLES });
      return { items: users.map(toMember), nextCursor };
    },
    async add(actorId, { email, role }, via = 'screen') {
      const clean = email.trim().toLowerCase();
      const { users } = await identity.listUsers({ q: clean, limit: 10 });
      const person = users.find((user) => user.email === clean);
      if (!person)
        throw new AppError('NOT_FOUND', 'No account with that email. Ask them to sign up first.');
      return assign({ actorId, via, targetId: person.id, role });
    },
    assign,
    async changes(limit) {
      return describeChanges(identity, await repository.latest(limit));
    },
  };
}
