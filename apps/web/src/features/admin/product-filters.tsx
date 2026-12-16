'use client';

import { useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { AdminCategory } from './admin-types';
import type { ProductQuery } from './use-product-list';

interface ProductFiltersProps {
  query: ProductQuery;
  categories: AdminCategory[];
  onChange: (next: ProductQuery) => void;
}

/** Search by name or SKU, a category, and active or archived. Typing waits a moment before searching. */
export function ProductFilters({ query, categories, onChange }: ProductFiltersProps) {
  const [text, setText] = useState(query.q);
  useEffect(() => {
    const timer = setTimeout(() => {
      if (text.trim() !== query.q) onChange({ ...query, q: text.trim() });
    }, 300);
    return () => clearTimeout(timer);
  }, [text, query, onChange]);

  return (
    <div className="grid gap-4 md:grid-cols-[2fr_1fr_1fr]">
      <label className="flex flex-col gap-1.5">
        <span className="font-semibold">Search by name or SKU</span>
        <Input type="search" value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="font-semibold">Category</span>
        <Select
          value={query.category}
          onValueChange={(category) => onChange({ ...query, category })}
          options={[
            { value: '', label: 'All categories' },
            ...categories.map((category) => ({ value: category.slug, label: category.name })),
          ]}
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="font-semibold">Show</span>
        <Select
          value={query.archived}
          onValueChange={(archived) =>
            onChange({ ...query, archived: archived as ProductQuery['archived'] })
          }
          options={[
            { value: '', label: 'All' },
            { value: 'false', label: 'Active' },
            { value: 'true', label: 'Archived' },
          ]}
        />
      </label>
    </div>
  );
}
