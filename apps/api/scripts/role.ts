import { USER_ROLES, toRole, type UserRole } from '@playpeak/shared';
import { compose } from '../src/composition';
import { loadRootEnvFile, loadSettings } from '../src/config/load-settings';

const USAGE = `Usage: bun run role:set -- <email> <${USER_ROLES.join(' | ')}>`;

/**
 * Makes a person an admin or manager, or takes the role away (docs/OPERATIONS.md). The same rules as the Team screen
 * apply, and the change is recorded. It never prints the email back, only what changed.
 */
async function main(): Promise<void> {
  const [email, role] = process.argv.slice(2).filter((arg) => arg !== '--');
  if (!email || !role || toRole(role) !== role) {
    console.error(USAGE);
    process.exit(1);
  }
  loadRootEnvFile();
  const { team, database } = await compose(loadSettings());
  try {
    const who = await team.add(null, { email, role: role as UserRole }, 'command');
    console.log(`Done. ${who.name} is now ${who.role}.`);
  } finally {
    await database.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
