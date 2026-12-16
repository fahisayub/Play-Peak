'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { changePasswordBody } from '@playpeak/shared';
import { PasswordField } from '@/components/password-field';
import { Button } from '@/components/ui/button';
import { changePassword } from '@/features/auth/auth-requests';

/** Needs the current password. Other devices are signed out once it changes. */
export function PasswordForm() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [errors, setErrors] = useState<{ current?: string; next?: string }>({});
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const checked = changePasswordBody.safeParse({ currentPassword: current, newPassword: next });
    if (!checked.success) {
      const find = (field: string) =>
        checked.error.issues.find((i) => i.path[0] === field)?.message;
      return setErrors({
        ...(find('currentPassword') ? { current: find('currentPassword') as string } : {}),
        ...(find('newPassword') ? { next: find('newPassword') as string } : {}),
      });
    }
    setBusy(true);
    const result = await changePassword({ currentPassword: current, newPassword: next });
    setBusy(false);
    if (!result.ok) return setErrors({ current: result.message });
    setErrors({});
    setCurrent('');
    setNext('');
    toast('Password changed. Other devices were signed out.');
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <PasswordField
        label="Current password"
        autoComplete="current-password"
        value={current}
        onChange={(e) => setCurrent(e.target.value)}
        {...(errors.current ? { error: errors.current } : {})}
      />
      <PasswordField
        label="New password"
        autoComplete="new-password"
        hint="Use 8 or more characters."
        value={next}
        onChange={(e) => setNext(e.target.value)}
        {...(errors.next ? { error: errors.next } : {})}
      />
      <div>
        <Button type="submit" variant="primary" loading={busy}>
          Change password
        </Button>
      </div>
    </form>
  );
}
