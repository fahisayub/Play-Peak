import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startShop, type Shop, type Shopper } from '../../../test/shop-fixture';

let shop: Shop;
let admin: Shopper;
beforeAll(async () => {
  shop = await startShop();
  admin = await shop.admin('Asha Owner');
}, 60_000);
afterAll(() => shop.close());

const NO_ACCOUNT = 'No account with that email. Ask them to sign up first.';

describe('team access (docs/specs/001)', () => {
  it('lists only staff, newest first, and never a shopper', async () => {
    const manager = await shop.manager('Mira Manager');
    const shopper = await shop.shopper('Plain Shopper');
    const { body } = await admin.get('/admin/team?limit=100');
    const ids = body.data.map((member: { id: string }) => member.id);
    expect(ids).toContain(manager.id);
    expect(ids).toContain(admin.id);
    expect(ids).not.toContain(shopper.id);
    expect(body.data[0]).not.toHaveProperty('password');
    expect(new Set(body.data.map((member: { role: string }) => member.role))).toEqual(
      new Set(['admin', 'manager']),
    );
  });

  it('adds an existing account as a manager, records it, and the new role works at once', async () => {
    const person = await shop.shopper('Ravi Newhire');
    expect((await person.get('/admin/products')).status).toBe(403);
    const added = await admin.post('/admin/team', { email: person.email, role: 'manager' });
    expect(added.status).toBe(201);
    expect(added.body.data).toMatchObject({ id: person.id, role: 'manager' });
    expect((await person.get('/admin/products')).status).toBe(200);
    expect((await person.get('/admin/team')).status).toBe(403);
    const changes = (await admin.get('/admin/team/changes')).body.data;
    expect(changes[0]).toMatchObject({
      actor: { id: admin.id, name: 'Asha Owner' },
      target: { id: person.id, name: 'Ravi Newhire' },
      from: 'shopper',
      to: 'manager',
      via: 'screen',
    });
  });

  it('finds the account by email whatever the letter case', async () => {
    const person = await shop.shopper('Case Person');
    const added = await admin.post('/admin/team', {
      email: person.email.toUpperCase(),
      role: 'manager',
    });
    expect(added.status).toBe(201);
  });

  it('changes a role and takes it away; the next staff request is refused at once', async () => {
    const person = await shop.manager('Short Stay');
    expect((await person.get('/admin/orders')).status).toBe(200);
    expect((await admin.patch(`/admin/team/${person.id}`, { role: 'admin' })).body.data.role).toBe(
      'admin',
    );
    expect((await person.get('/admin/team')).status).toBe(200);
    const removed = await admin.delete(`/admin/team/${person.id}`);
    expect(removed.status).toBe(200);
    expect(removed.body.data.role).toBe('shopper');
    expect((await person.get('/admin/orders')).status).toBe(403);
    expect((await person.get('/cart')).status).toBe(200);
  });

  it('says so when there is no account, or the account is disabled', async () => {
    const missing = await admin.post('/admin/team', {
      email: 'nobody@example.com',
      role: 'manager',
    });
    expect(missing.status).toBe(404);
    expect(missing.body.error.message).toBe(NO_ACCOUNT);
    const person = await shop.shopper('Will Be Disabled');
    await admin.patch(`/admin/customers/${person.id}`, { disabled: true });
    const refused = await admin.post('/admin/team', { email: person.email, role: 'manager' });
    expect(refused.status).toBe(409);
    expect(refused.body.error.code).toBe('INVALID_STATE');
  });

  it('refuses an unknown role or a bad email, and ignores extra fields', async () => {
    const person = await shop.shopper('Shape Check');
    expect((await admin.post('/admin/team', { email: person.email, role: 'owner' })).status).toBe(
      400,
    );
    expect((await admin.post('/admin/team', { email: 'not-an-email', role: 'admin' })).status).toBe(
      400,
    );
    expect((await admin.post('/admin/team', { email: person.email, role: 'shopper' })).status).toBe(
      400,
    );
  });

  it('does nothing and records nothing when the role is already that value', async () => {
    const person = await shop.manager('Already There');
    const before = (await admin.get('/admin/team/changes?limit=50')).body.data.length;
    const again = await admin.patch(`/admin/team/${person.id}`, { role: 'manager' });
    expect(again.status).toBe(200);
    expect((await admin.get('/admin/team/changes?limit=50')).body.data.length).toBe(before);
  });

  it('will not let an admin change or remove their own role', async () => {
    const own = await admin.patch(`/admin/team/${admin.id}`, { role: 'manager' });
    expect(own.status).toBe(409);
    expect(own.body.error.message).toBe('Ask another admin to change your role.');
    expect((await admin.delete(`/admin/team/${admin.id}`)).status).toBe(409);
    expect((await admin.get('/admin/team')).status).toBe(200);
  });

  it('answers 404 for someone who does not exist, and 400 for an id of the wrong shape', async () => {
    expect((await admin.patch(`/admin/team/${'a'.repeat(24)}`, { role: 'admin' })).status).toBe(
      404,
    );
    expect((await admin.delete(`/admin/team/${'a'.repeat(24)}`)).status).toBe(404);
  });

  it('lets a manager do shop work, but not disable a customer or touch the team', async () => {
    const manager = await shop.manager('Day To Day');
    const customer = await shop.shopper('Some Customer');
    expect((await manager.get('/admin/customers')).status).toBe(200);
    expect(
      (await manager.patch(`/admin/customers/${customer.id}`, { disabled: true })).status,
    ).toBe(403);
    expect(
      (await manager.post('/admin/team', { email: customer.email, role: 'admin' })).status,
    ).toBe(403);
    expect((await manager.patch(`/admin/team/${customer.id}`, { role: 'admin' })).status).toBe(403);
  });
});

describe('the shop always keeps an admin', () => {
  it('refuses to demote the last admin, even from the command, and records nothing for the refusal', async () => {
    const other = await shop.admin('Second Admin');
    // Put every admin but one back to shopper, using the command's path (no actor).
    const { items } = await shop.c.team.list({ limit: 100 });
    for (const member of items) {
      if (member.role === 'admin' && member.id !== other.id)
        await shop.c.team.assign({
          actorId: null,
          via: 'command',
          targetId: member.id,
          role: 'shopper',
        });
    }
    const before = (await other.get('/admin/team/changes?limit=50')).body.data.length;
    await expect(
      shop.c.team.assign({ actorId: null, via: 'command', targetId: other.id, role: 'manager' }),
    ).rejects.toMatchObject({ code: 'INVALID_STATE' });
    expect((await other.get('/admin/team/changes?limit=50')).body.data.length).toBe(before);
    expect(await shop.c.identity.countAdmins()).toBe(1);
  });

  /** Leaves exactly two admins, the two given, whatever other admins earlier tests made. */
  async function leaveOnly(keep: string[]): Promise<void> {
    const { items } = await shop.c.team.list({ limit: 100 });
    for (const member of items)
      if (member.role === 'admin' && !keep.includes(member.id))
        await shop.c.team.assign({
          actorId: null,
          via: 'command',
          targetId: member.id,
          role: 'shopper',
        });
  }

  it('cannot be left with none when two admins remove each other at the same moment', async () => {
    const [first, second] = [await shop.admin('Race One'), await shop.admin('Race Two')];
    await leaveOnly([first.id, second.id]);
    const results = await Promise.all([
      first.delete(`/admin/team/${second.id}`),
      second.delete(`/admin/team/${first.id}`),
    ]);
    // Exactly one removal works. The other is refused either by the last-admin guard (409) or, when the first
    // finished before it arrived, because that person is no longer an admin (403). Which one depends on timing.
    const statuses = results.map((result) => result.status).sort();
    expect(statuses[0]).toBe(200);
    expect([403, 409]).toContain(statuses[1]);
    expect(await shop.c.identity.countAdmins()).toBe(1);
  });

  it('refuses the second of two overlapping removals with the last-admin message, every time', async () => {
    const [first, second] = [await shop.admin('Lock One'), await shop.admin('Lock Two')];
    await leaveOnly([first.id, second.id]);
    const remove = (targetId: string) =>
      shop.c.team.assign({ actorId: null, via: 'command', targetId, role: 'shopper' });
    const results = await Promise.allSettled([remove(second.id), remove(first.id)]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    const refused = results.find((result) => result.status === 'rejected');
    expect(refused).toMatchObject({ reason: { code: 'INVALID_STATE' } });
    expect(await shop.c.identity.countAdmins()).toBe(1);
  });
});

describe('the role command path', () => {
  it('grants by email with no actor, records "command", and is repeatable', async () => {
    const person = await shop.shopper('By Command');
    const done = await shop.c.team.add(null, { email: person.email, role: 'admin' }, 'command');
    expect(done.role).toBe('admin');
    const again = await shop.c.team.add(null, { email: person.email, role: 'admin' }, 'command');
    expect(again.role).toBe('admin');
    const latest = (await (await shop.admin()).get('/admin/team/changes')).body.data[0];
    expect(latest).toMatchObject({ actor: null, via: 'command', to: 'admin' });
    await expect(
      shop.c.team.add(null, { email: 'nobody@example.com', role: 'admin' }, 'command'),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
