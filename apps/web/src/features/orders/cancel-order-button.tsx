'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { apiRequest } from '@/lib/api/browser-request';

/** "Cancel order", only shown while the order is Placed, and only after a confirm (ORD-2). */
export function CancelOrderButton({
  orderId,
  orderNumber,
}: {
  orderId: string;
  orderNumber: string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function cancel() {
    setBusy(true);
    const result = await apiRequest('POST', `/api/v1/orders/${orderId}/cancel`);
    setBusy(false);
    setOpen(false);
    toast(result.ok ? 'Order cancelled.' : result.message);
    // Either way the page shows the order as it is now.
    router.refresh();
  }

  return (
    <>
      <Button type="button" variant="destructive" onClick={() => setOpen(true)}>
        Cancel order
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>Cancel order {orderNumber}?</DialogTitle>
          <DialogDescription>
            You can only cancel before it is packed. This cannot be undone.
          </DialogDescription>
          <DialogActions>
            <DialogClose asChild>
              <Button type="button" variant="secondary">
                Keep my order
              </Button>
            </DialogClose>
            <Button type="button" variant="destructive" loading={busy} onClick={cancel}>
              Cancel order
            </Button>
          </DialogActions>
        </DialogContent>
      </Dialog>
    </>
  );
}
