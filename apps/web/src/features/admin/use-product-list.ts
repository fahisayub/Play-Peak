'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from '@/lib/api/browser-request';
import type { AdminProduct } from './product-types';

export interface ProductQuery {
  q: string;
  category: string;
  archived: '' | 'true' | 'false';
  page: number;
}

const toPath = ({ q, category, archived, page }: ProductQuery): string => {
  const params = new URLSearchParams({ page: String(page), pageSize: '20' });
  if (q) params.set('q', q);
  if (category) params.set('category', category);
  if (archived) params.set('archived', archived);
  return `/api/v1/admin/products?${params}`;
};

/** Reads one numbered page of products for the filters given; an answer to an older query is ignored. */
export function useProductList(query: ProductQuery) {
  const [items, setItems] = useState<AdminProduct[]>([]);
  const [pageCount, setPageCount] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef('');
  const path = toPath(query);

  const load = useCallback(async () => {
    latest.current = path;
    setLoading(true);
    const result = await apiRequest<AdminProduct[]>('GET', path);
    if (latest.current !== path) return;
    setLoading(false);
    if (!result.ok) return setError(result.message);
    setError(null);
    setItems(result.data);
    setPageCount(result.meta?.pageCount ?? 1);
  }, [path]);

  useEffect(() => {
    void load();
  }, [load]);

  return { items, pageCount, loading, error, reload: load };
}
