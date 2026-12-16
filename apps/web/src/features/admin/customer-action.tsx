'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Button } from '@/components/ui/button';
import { apiRequest } from '@/lib/api/browser-request';
import type { AdminCustomer } from './admin-types';

/** "Disable" or "Enable", after a confirm that says what it does to the person (ADM-5). */
export function CustomerAction({
  person,
  onChanged,
}: {
  person: AdminCustomer;
  onChanged: (next: AdminCustomer) => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const disabling = !person.disabled;

  async function go() {
    setBusy(true);
    const result = await apiRequest<AdminCustomer>(
      'PATCH',
      `/api/v1/admin/customers/${person.id}`,
      {
        disabled: disabling,
      },
    );
    setBusy(false);
    setOpen(false);
    if (result.ok) {
      onChanged(result.data);
      toast(disabling ? 'Account disabled.' : 'Account enabled.');
    } else toast(result.message);
  }

  return (
    <>
      <Button
        type="button"
        size="small"
        variant={disabling ? 'destructive' : 'secondary'}
        onClick={() => setOpen(true)}
      >
        {disabling ? 'Disable' : 'Enable'}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`${disabling ? 'Disable' : 'Enable'} ${person.name}?`}
        description={
          disabling
            ? 'They will be signed out and cannot log in until you enable the account again. Their orders stay.'
            : 'They will be able to log in again.'
        }
        confirmLabel={disabling ? 'Disable' : 'Enable'}
        destructive={disabling}
        busy={busy}
        onConfirm={go}
      />
    </>
  );
}
