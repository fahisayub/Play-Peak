'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { apiRequest } from '@/lib/api/browser-request';
import type { AdminCategory } from './admin-types';

/** One name and a description, then "Add category". A duplicate name is refused under the field. */
export function AddCategory({ onAdded }: { onAdded: (category: AdminCategory) => void }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await apiRequest<AdminCategory>('POST', '/api/v1/admin/categories', {
      name,
      description,
    });
    setBusy(false);
    if (!result.ok) return setError(result.fields?.name ?? result.message);
    setError(undefined);
    setName('');
    setDescription('');
    onAdded(result.data);
    toast('Category added.');
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      className="grid gap-4 rounded-card border border-rule bg-card p-5 md:grid-cols-[1fr_2fr_auto] md:items-end"
    >
      <FormField label="Name" {...(error ? { error } : {})}>
        {(control) => <Input {...control} value={name} onChange={(e) => setName(e.target.value)} />}
      </FormField>
      <FormField label="Description">
        {(control) => (
          <Input
            {...control}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        )}
      </FormField>
      <Button type="submit" variant="primary" loading={busy}>
        Add category
      </Button>
    </form>
  );
}
