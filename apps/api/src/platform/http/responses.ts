import type { Response } from 'express';

export interface PageMeta {
  total: number;
  page: number;
  pageCount: number;
}
export interface CursorMeta {
  nextCursor: string | null;
}

/** Success shape: `{ data, meta? }` (docs/ARCHITECTURE.md §4). */
export function sendData<T>(
  res: Response,
  data: T,
  options: { meta?: PageMeta | CursorMeta; status?: number } = {},
): void {
  const { meta, status = 200 } = options;
  res.status(status).json(meta ? { data, meta } : { data });
}

export function pageMeta(total: number, page: number, pageSize: number): PageMeta {
  return { total, page, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}
