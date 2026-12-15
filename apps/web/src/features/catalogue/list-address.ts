import { toAddressQuery, type ListFilters } from './list-filters';

/** The address of a list page with these filters: `/products?age=5`. */
export function listHref(basePath: string, filters: ListFilters): string {
  const query = toAddressQuery(filters);
  return query ? `${basePath}?${query}` : basePath;
}
