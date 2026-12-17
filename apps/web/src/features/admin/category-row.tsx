'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { apiRequest } from '@/lib/api/browser-request';
import type { AdminCategory } from './admin-types';

interface CategoryRowProps {
  category: AdminCategory;
  onChange: (category: AdminCategory) => void;
  onRemoved: (id: string) => void;
}

/** A category with its game count. "Rename" opens the fields in place; "Delete" asks first. */
export function CategoryRow({ category, onChange, onRemoved }: CategoryRowProps) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(category.name);
  const [description, setDescription] = useState(category.description);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const path = `/api/v1/admin/categories/${category.id}`;

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await apiRequest<AdminCategory>('PATCH', path, { name, description });
    setBusy(false);
    if (!result.ok) return setError(result.fields?.name ?? result.message);
    setError(undefined);
    setEditing(false);
    onChange(result.data);
    toast('Category saved.');
  }

  async function remove() {
    setBusy(true);
    const result = await apiRequest('DELETE', path);
    setBusy(false);
    setConfirming(false);
    if (result.ok) onRemoved(category.id);
    else toast(result.message);
  }

  if (editing) {
    return (
      <li className="rounded-card border border-ink bg-card p-5">
        <form onSubmit={save} noValidate className="flex flex-col gap-4">
          <FormField label="Name" {...(error ? { error } : {})}>
            {(c) => <Input {...c} value={name} onChange={(e) => setName(e.target.value)} />}
          </FormField>
          <FormField label="Description">
            {(c) => (
              <Input {...c} value={description} onChange={(e) => setDescription(e.target.value)} />
            )}
          </FormField>
          <div className="flex gap-3">
            <Button type="submit" variant="primary" loading={busy}>
              Save
            </Button>
            <Button type="button" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </li>
    );
  }
  return (
    <li className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-rule bg-card p-5">
      <div>
        <p className="font-heading text-xl font-bold">{category.name}</p>
        <p className="text-[0.9375rem] text-ink-soft">
          {category.productCount === 1 ? '1 game' : `${category.productCount} games`}
          {category.description ? `. ${category.description}` : ''}
        </p>
      </div>
      <div className="flex gap-3">
        <Button type="button" size="small" onClick={() => setEditing(true)}>
          Rename
        </Button>
        <Button
          type="button"
          size="small"
          variant="destructive"
          onClick={() => setConfirming(true)}
        >
          Delete
        </Button>
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Delete ${category.name}?`}
        description={
          category.productCount > 0
            ? `It still has ${category.productCount} games, so it cannot be deleted. Move them first.`
            : 'This cannot be undone.'
        }
        confirmLabel="Delete"
        destructive
        busy={busy}
        onConfirm={remove}
      />
    </li>
  );
}
