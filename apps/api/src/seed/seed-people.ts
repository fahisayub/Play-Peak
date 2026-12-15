import { randomBytes } from 'node:crypto';
import type { Identity, IdentityProvider } from '../platform/auth/identity.port';

export interface PeopleReport {
  adminCreated: boolean;
  /** Printed once, only when the demo shopper is created. Never stored anywhere else. */
  demoShopper?: { email: string; password: string };
}

export const DEMO_SHOPPER_EMAIL = 'shopper@example.com';

async function findByEmail(
  identity: IdentityProvider,
  email: string,
): Promise<Identity | undefined> {
  const { users } = await identity.listUsers({ q: email, limit: 10 });
  return users.find((user) => user.email === email.toLowerCase());
}

export async function seedPeople(
  identity: IdentityProvider,
  admin: { email: string; password: string },
  options: { demo: boolean },
): Promise<PeopleReport> {
  const report: PeopleReport = { adminCreated: false };
  if (!(await findByEmail(identity, admin.email))) {
    await identity.createUser({
      name: 'Play Peak admin',
      email: admin.email,
      password: admin.password,
      role: 'admin',
    });
    report.adminCreated = true;
  }
  if (options.demo && !(await findByEmail(identity, DEMO_SHOPPER_EMAIL))) {
    const password = randomBytes(12).toString('base64url');
    await identity.createUser({ name: 'Demo Shopper', email: DEMO_SHOPPER_EMAIL, password });
    report.demoShopper = { email: DEMO_SHOPPER_EMAIL, password };
  }
  return report;
}
