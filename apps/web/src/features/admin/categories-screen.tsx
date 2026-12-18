'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/empty-state';
import { InlineError } from '@/components/inline-error';
import { Skeleton } from '@/components/ui/skeleton';
import { apiRequest } from '@/lib/api/browser-request';
import { AddCategory } from './add-category';
import { CategoryRow } from './category-row';
import type { AdminCategory } from './admin-types';

const PATH = '/api/v1/admin/categories';

/** Categories with their product counts: add, rename in place, delete (docs/SCREENS.md section 7). */
export function CategoriesScreen() {
  const [rows, setRows] = useState<AdminCategory[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const result = await apiRequest<AdminCategory[]>('GET', PATH);
    if (result.ok) setRows(result.data);
    else setError(result.message);
  }
  useEffect(() => {
    void load();
  }, []);

  const change = (next: AdminCategory) =>
    setRows((list) => (list ?? []).map((row) => (row.id === next.id ? next : row)));
  const added = (next: AdminCategory) => setRows((list) => [...(list ?? []), next]);
  const removed = (id: string) => {
    setRows((list) => (list ?? []).filter((row) => row.id !== id));
    toast('Category deleted.');
  };

  return (
    <section aria-labelledby="categories-heading" className="flex flex-col gap-6">
      <h1 id="categories-heading">Categories</h1>
      <AddCategory onAdded={added} />
      {error ? <InlineError message={error} onRetry={() => void load()} /> : null}
      {!rows && !error ? <Skeleton className="h-40" /> : null}
      {rows && rows.length === 0 ? <EmptyState message="Add your first category." /> : null}
      {rows && rows.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {rows.map((row) => (
            <CategoryRow key={row.id} category={row} onChange={change} onRemoved={removed} />
          ))}
        </ul>
      ) : null}
    </section>
  );
}
