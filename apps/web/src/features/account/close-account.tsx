'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { PasswordField } from '@/components/password-field';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { SESSION_CHANGED } from '@/features/auth/auth-paths';
import { apiRequest } from '@/lib/api/browser-request';

/** Asks for the password and says what goes and what stays before closing the account (ACC-2). */
export function CloseAccount() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function close() {
    setBusy(true);
    const result = await apiRequest('POST', '/api/v1/account/close', { password });
    setBusy(false);
    if (!result.ok) return setError(result.fields?.password ?? result.message);
    setOpen(false);
    window.dispatchEvent(new Event(SESSION_CHANGED));
    toast('Your account is closed.');
    router.push('/');
    router.refresh();
  }

  return (
    <>
      <Button type="button" variant="destructive" onClick={() => setOpen(true)}>
        Close my account
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>Close your account?</DialogTitle>
          <DialogDescription>
            Your reviews, cart and saved addresses are removed. Your past orders are kept for the
            shop&apos;s records, without your name. This cannot be undone.
          </DialogDescription>
          <PasswordField
            label="Your password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            {...(error ? { error } : {})}
          />
          <DialogActions>
            <DialogClose asChild>
              <Button type="button">Keep my account</Button>
            </DialogClose>
            <Button
              type="button"
              variant="destructive"
              loading={busy}
              disabled={!password}
              onClick={close}
            >
              Close my account
            </Button>
          </DialogActions>
        </DialogContent>
      </Dialog>
    </>
  );
}
