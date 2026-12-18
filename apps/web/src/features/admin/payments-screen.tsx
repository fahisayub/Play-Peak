'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  formatDate,
  formatMinor,
  PAYMENT_STATUSES,
  PAYMENT_STATUS_WORDS,
  paymentMethodName,
  type PaymentStatus,
} from '@playpeak/shared';
import { EmptyState } from '@/components/empty-state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { TAP_LINK } from '@/lib/tap-target';
import { AdminTable, Cell, th } from './admin-table';
import type { AdminPaymentRow } from './admin-types';
import { ListStatus } from './list-status';
import { LoadMore } from './load-more';
import { usePagedList } from './use-paged-list';

const HEADINGS = ['Date', 'Shopper', 'Amount', 'How', 'Status', 'Order'];

function listPath(status: '' | PaymentStatus, search: string): string {
  const query = new URLSearchParams({ limit: '20' });
  if (status) query.set('status', status);
  if (search) query.set('q', search);
  return `/api/v1/admin/payments?${query.toString()}`;
}

/** Every payment, newest first, with a status filter and a search, and a count of refunds still due (spec 007). */
export function PaymentsScreen() {
  const [status, setStatus] = useState<'' | PaymentStatus>('');
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  const list = usePagedList<AdminPaymentRow>(listPath(status, search));
  const due = list.meta?.refundsDue ?? 0;
  return (
    <section aria-labelledby="payments-heading" className="flex flex-col gap-6">
      <h1 id="payments-heading">Payments</h1>
      {due > 0 ? (
        <p
          role="status"
          className="rounded-field border border-rule bg-pink-tint p-4 font-semibold"
        >
          {due === 1 ? '1 refund is due.' : `${due} refunds are due.`} Open a payment marked Refund
          due to try again.
        </p>
      ) : null}
      <form
        className="flex flex-wrap items-end gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          setSearch(typed.trim());
        }}
      >
        <label className="flex min-w-60 flex-col gap-1.5">
          <span className="font-semibold">Search</span>
          <Input
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            placeholder="Order number, email or payment id"
          />
        </label>
        <Button type="submit" variant="secondary">
          Search
        </Button>
        <label className="flex flex-col gap-1.5">
          <span className="font-semibold">Status</span>
          <Select
            value={status}
            onValueChange={(value) => setStatus(value as '' | PaymentStatus)}
            options={[
              { value: '', label: 'All' },
              ...PAYMENT_STATUSES.map((value) => ({ value, label: PAYMENT_STATUS_WORDS[value] })),
            ]}
          />
        </label>
      </form>
      <ListStatus
        error={list.error}
        loading={list.loading}
        count={list.items.length}
        onRetry={list.reload}
        empty={<EmptyState message="No payments here yet." />}
      />
      {list.items.length > 0 ? (
        <AdminTable label="Payments">
          <thead>
            <tr>
              {HEADINGS.map((heading) => (
                <th key={heading} scope="col" className={th}>
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.items.map((payment) => (
              <tr key={payment.id}>
                <Cell>
                  <Link
                    href={`/admin/payments/${payment.id}`}
                    className={`${TAP_LINK} font-semibold`}
                  >
                    {formatDate(payment.createdAt)}
                  </Link>
                </Cell>
                <Cell>{payment.customerName}</Cell>
                <Cell className="tabular-nums">
                  {formatMinor(payment.amountMinor, payment.currency)}
                </Cell>
                <Cell>{paymentMethodName(payment.method) ?? 'Not known'}</Cell>
                <Cell>{PAYMENT_STATUS_WORDS[payment.status]}</Cell>
                <Cell>{payment.order?.orderNumber ?? 'No order'}</Cell>
              </tr>
            ))}
          </tbody>
        </AdminTable>
      ) : null}
      <LoadMore list={list} />
    </section>
  );
}
