'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { apiRequest } from '@/lib/api/browser-request';
import type { TeamMember } from './admin-types';
import { ROLE_HELP, STAFF_OPTIONS } from './team-labels';

/** An email and a role. The person needs an account first, because the shop sends no invitations yet (Q58). */
export function AddTeamMember({ onAdded }: { onAdded: (member: TeamMember) => void }) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'manager' | 'admin'>('manager');
  const [errors, setErrors] = useState<{ email?: string; role?: string }>({});
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await apiRequest<TeamMember>('POST', '/api/v1/admin/team', { email, role });
    setBusy(false);
    if (!result.ok) return setErrors({ email: result.fields?.email ?? result.message });
    setErrors({});
    setEmail('');
    onAdded(result.data);
    toast(`${result.data.name} is now on the team.`);
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      className="grid gap-4 rounded-card border border-rule bg-card p-5 md:grid-cols-[2fr_1fr_auto] md:items-start"
    >
      <FormField
        label="Their email"
        hint="They need an account first. Ask them to sign up, then add them here."
        {...(errors.email ? { error: errors.email } : {})}
      >
        {(c) => (
          <Input
            {...c}
            type="email"
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        )}
      </FormField>
      <FormField label="Role" hint={ROLE_HELP[role]}>
        {(c) => (
          <Select
            {...c}
            value={role}
            onValueChange={(next) => setRole(next as 'manager' | 'admin')}
            options={STAFF_OPTIONS}
          />
        )}
      </FormField>
      <Button type="submit" variant="primary" loading={busy} className="md:mt-7">
        Add to team
      </Button>
    </form>
  );
}
