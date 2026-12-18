'use client';

import { useState } from 'react';
import { formatMinor } from '@playpeak/shared';
import { InlineError } from '@/components/inline-error';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { apiRequest } from '@/lib/api/browser-request';
import type { AdminOrder } from './admin-types';

/** "Cancel and refund", for admins, on a Placed or Packed order. Asks why, and names the amount going back. */
export function CancelRefundButton({
  order,
  onDone,
}: {
  order: AdminOrder;
  onDone: (next: AdminOrder) => void;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const amount = formatMinor(order.totalMinor, order.currency);

  async function cancel() {
    setBusy(true);
    const result = await apiRequest<AdminOrder>('POST', `/api/v1/admin/orders/${order.id}/cancel`, {
      reason: reason.trim(),
    });
    setBusy(false);
    if (!result.ok) return setError(result.message);
    setOpen(false);
    onDone(result.data);
  }

  return (
    <>
      <Button type="button" variant="destructive" onClick={() => setOpen(true)}>
        Cancel and refund
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>
            Cancel order {order.orderNumber} and refund {amount}?
          </DialogTitle>
          <DialogDescription>
            The games go back on the shelf and the shopper gets the whole {amount} back. This cannot
            be undone.
          </DialogDescription>
          <label className="flex flex-col gap-1.5">
            <span className="font-semibold">Why are you cancelling?</span>
            <Textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={200}
              rows={3}
            />
          </label>
          {error ? <InlineError message={error} /> : null}
          <DialogActions>
            <DialogClose asChild>
              <Button type="button" variant="secondary">
                Keep the order
              </Button>
            </DialogClose>
            <Button
              type="button"
              variant="destructive"
              loading={busy}
              disabled={reason.trim().length < 3}
              onClick={cancel}
            >
              Cancel and refund {amount}
            </Button>
          </DialogActions>
        </DialogContent>
      </Dialog>
    </>
  );
}
