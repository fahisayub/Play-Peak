'use client';

import { useState } from 'react';
import { ADDRESSES_PER_USER } from '@playpeak/shared';
import { AddressForm } from '@/features/addresses/address-form';
import { addressLines, showPhone, type AddressData } from '@/features/addresses/address-types';
import { Button } from '@/components/ui/button';

interface AddressPickerProps {
  addresses: AddressData[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAdded: (address: AddressData) => void;
}

/** Saved addresses to choose from, and "Add new" that opens the address form right here (docs/SCREENS.md, Checkout). */
export function AddressPicker({ addresses, selectedId, onSelect, onAdded }: AddressPickerProps) {
  const [adding, setAdding] = useState(addresses.length === 0);
  const full = addresses.length >= ADDRESSES_PER_USER;

  if (adding) {
    return (
      <div className="rounded-card border border-rule bg-card p-5">
        <AddressForm
          onSaved={(address) => {
            onAdded(address);
            setAdding(false);
          }}
          onCancel={addresses.length ? () => setAdding(false) : undefined}
        />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <div
        role="radiogroup"
        aria-label="Where should we send it?"
        className="grid gap-3 md:grid-cols-2"
      >
        {addresses.map((address) => {
          const [name, ...rest] = addressLines(address);
          return (
            <label
              key={address.id}
              className="flex cursor-pointer items-start gap-3 rounded-card border-[1.5px] border-rule bg-card p-4 has-[:checked]:border-ink"
            >
              <input
                type="radio"
                name="address"
                checked={selectedId === address.id}
                onChange={() => onSelect(address.id)}
                className="mt-1 size-5 accent-[var(--pp-ink)]"
              />
              <span>
                <span className="block font-semibold">{name}</span>
                {rest.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
                <span className="block text-ink-soft">{showPhone(address.phone)}</span>
              </span>
            </label>
          );
        })}
      </div>
      <Button
        type="button"
        size="small"
        className="self-start"
        disabled={full}
        onClick={() => setAdding(true)}
      >
        Add new address
      </Button>
    </div>
  );
}
