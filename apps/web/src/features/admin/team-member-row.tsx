'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { formatDate } from '@playpeak/shared';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { apiRequest } from '@/lib/api/browser-request';
import { Cell } from './admin-table';
import type { TeamMember } from './admin-types';
import { ROLE_LABEL, STAFF_OPTIONS } from './team-labels';

interface RowProps {
  member: TeamMember;
  isMe: boolean;
  onChanged: (next: TeamMember) => void;
  onRemoved: (id: string) => void;
}

/** A role drop-down and a Remove button. Your own row has neither: ask another admin (docs/specs/001). */
export function TeamMemberRow({ member, isMe, onChanged, onRemoved }: RowProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const url = `/api/v1/admin/team/${member.id}`;

  async function changeRole(role: string) {
    const result = await apiRequest<TeamMember>('PATCH', url, { role });
    if (!result.ok) return void toast(result.message);
    onChanged(result.data);
    toast(`${member.name} is now ${ROLE_LABEL[result.data.role].toLowerCase()}.`);
  }

  async function remove() {
    setBusy(true);
    const result = await apiRequest<TeamMember>('DELETE', url);
    setBusy(false);
    setOpen(false);
    if (!result.ok) return void toast(result.message);
    onRemoved(member.id);
    toast(`${member.name} is no longer on the team.`);
  }

  return (
    <tr>
      <Cell className="font-semibold">
        {member.name}
        {isMe ? <span className="ml-2 font-normal text-ink-soft">(you)</span> : null}
      </Cell>
      <Cell>{member.email}</Cell>
      <Cell className="min-w-44">
        {isMe ? (
          ROLE_LABEL[member.role]
        ) : (
          <Select
            aria-label={`Role for ${member.name}`}
            value={member.role}
            onValueChange={(role) => void changeRole(role)}
            options={STAFF_OPTIONS}
          />
        )}
      </Cell>
      <Cell>{formatDate(member.createdAt, { withTime: false })}</Cell>
      <Cell>
        {isMe ? null : (
          <>
            <Button type="button" size="small" variant="destructive" onClick={() => setOpen(true)}>
              Remove
            </Button>
            <ConfirmDialog
              open={open}
              onOpenChange={setOpen}
              title={`Remove ${member.name} from the team?`}
              description="They keep their account and can still shop, but can no longer open the admin pages."
              confirmLabel="Remove"
              destructive
              busy={busy}
              onConfirm={remove}
            />
          </>
        )}
      </Cell>
    </tr>
  );
}
