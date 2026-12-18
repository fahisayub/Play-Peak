'use client';

import Link from 'next/link';
import { useState } from 'react';
import { formatDate, formatMinor, ORDER_STATUSES, type OrderStatus } from '@playpeak/shared';
import { EmptyState } from '@/components/empty-state';
import { Select } from '@/components/ui/select';
import { STATUS_LABEL } from '@/features/orders/order-status';
import { AdminTable, Cell, th } from './admin-table';
import type { AdminOrderRow } from './admin-types';
import { ListStatus } from './list-status';
import { LoadMore } from './load-more';
import { usePagedList } from './use-paged-list';
import { TAP_LINK } from '@/lib/tap-target';

/** All orders newest first, filtered by status, with "Load more" (docs/SCREENS.md section 7). */
export function OrdersScreen() {
  const [status, setStatus] = useState<'' | OrderStatus>('');
  const list = usePagedList<AdminOrderRow>(
    `/api/v1/admin/orders?limit=20${status ? `&status=${status}` : ''}`,
  );
  return (
    <section aria-labelledby="orders-heading" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 id="orders-heading">Orders</h1>
        <label className="flex flex-col gap-1.5">
          <span className="font-semibold">Status</span>
          <Select
            value={status}
            onValueChange={(value) => setStatus(value as '' | OrderStatus)}
            options={[
              { value: '', label: 'All' },
              ...ORDER_STATUSES.map((value) => ({ value, label: STATUS_LABEL[value] })),
            ]}
          />
        </label>
      </div>
      <ListStatus
        error={list.error}
        loading={list.loading}
        count={list.items.length}
        onRetry={list.reload}
        empty={<EmptyState message="No orders here yet." />}
      />
      {list.items.length > 0 ? (
        <AdminTable label="Orders">
          <thead>
            <tr>
              {['Number', 'Date', 'Customer', 'Total', 'Status'].map((heading) => (
                <th key={heading} scope="col" className={th}>
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.items.map((order) => (
              <tr key={order.id}>
                <Cell>
                  <Link href={`/admin/orders/${order.id}`} className={`${TAP_LINK} font-semibold`}>
                    {order.orderNumber}
                  </Link>
                </Cell>
                <Cell>{formatDate(order.createdAt, { withTime: false })}</Cell>
                <Cell>{order.customerName}</Cell>
                <Cell className="tabular-nums">
                  {formatMinor(order.totalMinor, order.currency)}
                </Cell>
                <Cell>{STATUS_LABEL[order.status]}</Cell>
              </tr>
            ))}
          </tbody>
        </AdminTable>
      ) : null}
      <LoadMore list={list} />
    </section>
  );
}
