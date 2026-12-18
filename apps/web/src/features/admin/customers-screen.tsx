'use client';

import { useEffect, useState } from 'react';
import { formatDate } from '@playpeak/shared';
import { EmptyState } from '@/components/empty-state';
import { Input } from '@/components/ui/input';
import { useSession } from '@/features/auth/use-session';
import { AdminTable, Cell, th } from './admin-table';
import type { AdminCustomer } from './admin-types';
import { CustomerAction } from './customer-action';
import { ListStatus } from './list-status';
import { LoadMore } from './load-more';
import { usePagedList } from './use-paged-list';

/** Waits a moment after typing so each key does not search. */
function useSettled(value: string, ms = 300): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

/** Name, email, joined and state; search; disable and enable after a confirm (docs/SCREENS.md section 7). */
export function CustomersScreen() {
  const [search, setSearch] = useState('');
  const q = useSettled(search.trim());
  const list = usePagedList<AdminCustomer>(
    `/api/v1/admin/customers?limit=20${q ? `&q=${encodeURIComponent(q)}` : ''}`,
  );
  const session = useSession();
  const me = session.status === 'signed-in' ? session.user.id : null;
  return (
    <section aria-labelledby="customers-heading" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 id="customers-heading">Customers</h1>
        <label className="flex w-full flex-col gap-1.5 md:w-72">
          <span className="font-semibold">Search by name or email</span>
          <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
      </div>
      <ListStatus
        error={list.error}
        loading={list.loading}
        count={list.items.length}
        onRetry={list.reload}
        empty={<EmptyState message="No customers match." />}
      />
      {list.items.length > 0 ? (
        <AdminTable label="Customers">
          <thead>
            <tr>
              {['Name', 'Email', 'Joined', 'State', ''].map((heading, index) => (
                <th key={heading || index} scope="col" className={th}>
                  {heading || <span className="sr-only">Actions</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.items.map((person) => (
              <tr key={person.id}>
                <Cell className="font-semibold">{person.name}</Cell>
                <Cell>{person.email}</Cell>
                <Cell>{formatDate(person.createdAt, { withTime: false })}</Cell>
                <Cell>{person.disabled ? 'Disabled' : 'Active'}</Cell>
                <Cell>
                  {person.id === me ? null : (
                    <CustomerAction
                      person={person}
                      onChanged={(next) => list.replace(next.id, next)}
                    />
                  )}
                </Cell>
              </tr>
            ))}
          </tbody>
        </AdminTable>
      ) : null}
      <LoadMore list={list} />
    </section>
  );
}
