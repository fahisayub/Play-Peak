'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest, type ResponseMeta } from '@/lib/api/browser-request';

export interface PagedList<T> {
  items: T[];
  loading: boolean;
  /** Set when the first page could not be loaded; "Load more" failures set `moreError`. */
  error: string | null;
  moreError: string | null;
  /** The first page's `meta`, for numbers that sit above a list. */
  meta: ResponseMeta | null;
  hasMore: boolean;
  loadMore: () => void;
  /** Reads the first page again, for example after a change. */
  reload: () => void;
  /** Replaces one row with its updated version, so a change shows without reading the list again. */
  replace: (id: string, next: T) => void;
  remove: (id: string) => void;
}

const withCursor = (path: string, cursor: string | null) =>
  cursor ? `${path}${path.includes('?') ? '&' : '?'}cursor=${encodeURIComponent(cursor)}` : path;

/**
 * A list read from the API in pages with a cursor, shown with "Load more" (Q24). A new `path` (a changed filter or
 * search) starts again from the first page, and an answer to an older path is ignored.
 */
export function usePagedList<T extends { id: string }>(path: string): PagedList<T> {
  const [items, setItems] = useState<T[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [moreError, setMoreError] = useState<string | null>(null);
  const [meta, setMeta] = useState<ResponseMeta | null>(null);
  const current = useRef(path);

  const read = useCallback(async (from: string | null, append: boolean) => {
    const wanted = current.current;
    setLoading(true);
    const result = await apiRequest<T[]>('GET', withCursor(wanted, from));
    if (wanted !== current.current) return;
    setLoading(false);
    if (!result.ok) return append ? setMoreError(result.message) : setError(result.message);
    setError(null);
    setMoreError(null);
    setItems((list) => (append ? [...list, ...result.data] : result.data));
    setCursor(result.meta?.nextCursor ?? null);
    if (!append) setMeta(result.meta ?? null);
  }, []);

  useEffect(() => {
    current.current = path;
    setItems([]);
    setCursor(null);
    void read(null, false);
  }, [path, read]);

  return {
    items,
    loading,
    error,
    moreError,
    meta,
    hasMore: cursor !== null,
    loadMore: () => void read(cursor, true),
    reload: () => void read(null, false),
    replace: (id, next) => setItems((list) => list.map((row) => (row.id === id ? next : row))),
    remove: (id) => setItems((list) => list.filter((row) => row.id !== id)),
  };
}
