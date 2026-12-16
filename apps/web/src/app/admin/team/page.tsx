import { TeamScreen } from '@/features/admin/team-screen';
import { requirePermission } from '@/features/auth/server-session';

export default async function AdminTeamPage() {
  const me = await requirePermission('team:manage', '/admin/team');
  return <TeamScreen meId={me.id} />;
}
