'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/empty-state';
import { Button } from '@/components/ui/button';
import { ADDRESSES_PER_USER } from '@playpeak/shared';
import { AddressCard } from './address-card';
import { AddressForm } from './address-form';
import { deleteAddress } from './address-requests';
import type { AddressData } from './address-types';

type Editing = 'new' | string | null;

/** The addresses page: the list with edit and delete, and the form for a new one (docs/SCREENS.md, Addresses). */
export function AddressManager({ initial }: { initial: AddressData[] }) {
  const [addresses, setAddresses] = useState(initial);
  const [editing, setEditing] = useState<Editing>(initial.length === 0 ? 'new' : null);
  const full = addresses.length >= ADDRESSES_PER_USER;

  const saved = (address: AddressData) => {
    setAddresses((list) =>
      list.some((a) => a.id === address.id)
        ? list.map((a) => (a.id === address.id ? address : a))
        : [...list, address],
    );
    setEditing(null);
    toast('Address saved.');
  };

  async function remove(address: AddressData) {
    const result = await deleteAddress(address.id);
    if (!result.ok) {
      toast(result.message);
      return;
    }
    setAddresses((list) => list.filter((a) => a.id !== address.id));
    toast('Address deleted.');
  }

  return (
    <div className="flex flex-col gap-6">
      {addresses.length === 0 && editing !== 'new' ? (
        <EmptyState message="Add your first address." />
      ) : null}
      <ul className="grid gap-4 md:grid-cols-2">
        {addresses.map((address) =>
          editing === address.id ? (
            <li
              key={address.id}
              className="rounded-card border border-rule bg-card p-5 md:col-span-2"
            >
              <AddressForm address={address} onSaved={saved} onCancel={() => setEditing(null)} />
            </li>
          ) : (
            <AddressCard
              key={address.id}
              address={address}
              onEdit={() => setEditing(address.id)}
              onDelete={() => remove(address)}
            />
          ),
        )}
      </ul>
      {editing === 'new' ? (
        <div className="rounded-card border border-rule bg-card p-5">
          <h2 className="mb-4 text-2xl">New address</h2>
          <AddressForm
            onSaved={saved}
            onCancel={addresses.length ? () => setEditing(null) : undefined}
          />
        </div>
      ) : (
        <div className="flex flex-col items-start gap-2">
          <Button type="button" variant="primary" disabled={full} onClick={() => setEditing('new')}>
            Add an address
          </Button>
          {full ? (
            <p className="text-[0.9375rem] text-ink-soft">
              You can save up to {ADDRESSES_PER_USER} addresses. Delete one to add another.
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
