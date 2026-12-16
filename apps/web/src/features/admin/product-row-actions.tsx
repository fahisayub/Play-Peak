'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Button } from '@/components/ui/button';
import { apiRequest } from '@/lib/api/browser-request';
import type { AdminProduct } from './product-types';

interface ActionProps {
  product: AdminProduct;
  onDone: () => void;
}

/** "Archive" when the game was ever ordered, "Delete" when not; the confirm says which will happen (ADM-2). */
export function RemoveProductButton({ product, onDone }: ActionProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const word = product.hasOrders ? 'Archive' : 'Delete';

  async function go() {
    setBusy(true);
    const result = await apiRequest<{ outcome: 'deleted' | 'archived' }>(
      'DELETE',
      `/api/v1/admin/products/${product.id}`,
    );
    setBusy(false);
    setOpen(false);
    if (!result.ok) return void toast(result.message);
    toast(result.data.outcome === 'archived' ? 'Product archived.' : 'Product deleted.');
    onDone();
  }

  return (
    <>
      <Button type="button" size="small" variant="destructive" onClick={() => setOpen(true)}>
        {word}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`${word} ${product.name}?`}
        description={
          product.hasOrders
            ? 'It has been ordered, so it will be archived: hidden from the shop, kept in past orders. You can restore it later.'
            : 'It has never been ordered, so it will be deleted for good, with its pictures.'
        }
        confirmLabel={word}
        destructive
        busy={busy}
        onConfirm={go}
      />
    </>
  );
}

export function RestoreProductButton({ product, onDone }: ActionProps) {
  const [busy, setBusy] = useState(false);

  async function go() {
    setBusy(true);
    const result = await apiRequest('POST', `/api/v1/admin/products/${product.id}/restore`);
    setBusy(false);
    if (!result.ok) return void toast(result.message);
    toast('Product restored.');
    onDone();
  }

  return (
    <Button type="button" size="small" loading={busy} onClick={go}>
      Restore
    </Button>
  );
}
