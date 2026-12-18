'use client';

import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { AddTeamMember } from './add-team-member';
import { AdminTable, th } from './admin-table';
import type { TeamMember } from './admin-types';
import { ListStatus } from './list-status';
import { LoadMore } from './load-more';
import { TeamChanges } from './team-changes';
import { TeamMemberRow } from './team-member-row';
import { usePagedList } from './use-paged-list';

/** Who is on the team, a form to add someone, and the latest role changes (docs/specs/001). */
export function TeamScreen({ meId }: { meId: string }) {
  const list = usePagedList<TeamMember>('/api/v1/admin/team?limit=50');
  const [version, setVersion] = useState(0);
  const changed = () => {
    list.reload();
    setVersion((value) => value + 1);
  };
  return (
    <section aria-labelledby="team-heading" className="flex flex-col gap-6">
      <h1 id="team-heading">Team</h1>
      <p className="text-ink-soft">
        Admins and managers can open the admin pages. Everyone else is a shopper.
      </p>
      <AddTeamMember onAdded={changed} />
      <ListStatus
        error={list.error}
        loading={list.loading}
        count={list.items.length}
        onRetry={list.reload}
        empty={<EmptyState message="No team members yet." />}
      />
      {list.items.length > 0 ? (
        <AdminTable label="Team">
          <thead>
            <tr>
              {['Name', 'Email', 'Role', 'Joined', ''].map((heading, index) => (
                <th key={heading || index} scope="col" className={th}>
                  {heading || <span className="sr-only">Actions</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.items.map((member) => (
              <TeamMemberRow
                key={member.id}
                member={member}
                isMe={member.id === meId}
                onChanged={(next) => {
                  list.replace(next.id, next);
                  setVersion((value) => value + 1);
                }}
                onRemoved={(id) => {
                  list.remove(id);
                  setVersion((value) => value + 1);
                }}
              />
            ))}
          </tbody>
        </AdminTable>
      ) : null}
      <LoadMore list={list} />
      <TeamChanges version={version} />
    </section>
  );
}
