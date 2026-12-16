'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { InlineError } from '@/components/inline-error';
import { apiRequest } from '@/lib/api/browser-request';
import { STATUS_LABEL } from '@/features/orders/order-status';
import type { AdminOrder } from './admin-types';

/** One button that names the next status. Delivered and Cancelled orders are final, so they have none. */
export function MoveOrderButton({
  order,
  onMoved,
}: {
  order: AdminOrder;
  onMoved: (order: AdminOrder) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const next = order.nextStatus;
  if (!next) {
    return <p className="font-semibold">{STATUS_LABEL[order.status]}. No more steps.</p>;
  }

  async function move() {
    setBusy(true);
    const result = await apiRequest<AdminOrder>(
      'PATCH',
      `/api/v1/admin/orders/${order.id}/status`,
      {
        status: next,
      },
    );
    setBusy(false);
    if (result.ok) {
      setError(undefined);
      onMoved(result.data);
    } else setError(result.message);
  }

  return (
    <div className="flex flex-col gap-3">
      <p>
        Now: <strong>{STATUS_LABEL[order.status]}</strong>
      </p>
      <Button type="button" variant="primary" loading={busy} onClick={move}>
        Mark as {STATUS_LABEL[next]}
      </Button>
      {error ? <InlineError message={error} /> : null}
    </div>
  );
}
