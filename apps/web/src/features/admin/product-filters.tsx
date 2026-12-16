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
          onChange={(e) => onChange({ ...query, category: e.target.value })}
        >
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.slug}>
              {category.name}
            </option>
          ))}
        </Select>
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="font-semibold">Show</span>
        <Select
          value={query.archived}
          onChange={(e) =>
            onChange({ ...query, archived: e.target.value as ProductQuery['archived'] })
          }
        >
          <option value="">All</option>
          <option value="false">Active</option>
          <option value="true">Archived</option>
        </Select>
      </label>
    </div>
  );
}
