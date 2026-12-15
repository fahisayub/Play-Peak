'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { addressLines, showPhone, type AddressData } from './address-types';

interface AddressCardProps {
  address: AddressData;
  onEdit: () => void;
  onDelete: () => Promise<void>;
}

/** One saved address with "Edit" and "Delete" (after a confirm). Past orders keep their own copy. */
export function AddressCard({ address, onEdit, onDelete }: AddressCardProps) {
  const [confirming, setConfirming] = useState(false);
  const [lineOne, ...rest] = addressLines(address);
  return (
    <li className="flex flex-col gap-3 rounded-card border border-rule bg-card p-5">
      <address className="not-italic">
        <p className="font-semibold">{lineOne}</p>
        {rest.map((text) => (
          <p key={text}>{text}</p>
        ))}
        <p className="text-ink-soft">{showPhone(address.phone)}</p>
      </address>
      <div className="flex gap-2">
        <Button type="button" size="small" onClick={onEdit}>
          Edit
        </Button>
        <Button type="button" size="small" variant="ghost" onClick={() => setConfirming(true)}>
          Delete
        </Button>
      </div>
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogTitle>Delete this address?</DialogTitle>
          <DialogDescription>
            {address.line}, {address.city}. Orders you already placed keep their own copy.
          </DialogDescription>
          <DialogActions>
            <DialogClose asChild>
              <Button type="button" variant="secondary">
                Keep it
              </Button>
            </DialogClose>
            <Button
              type="button"
              variant="destructive"
              onClick={async () => {
                await onDelete();
                setConfirming(false);
              }}
            >
              Delete address
            </Button>
          </DialogActions>
        </DialogContent>
      </Dialog>
    </li>
  );
}
