'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { Button } from '@/components/ui/button';
import { ProductPages } from './product-pages';
import { apiRequest } from '@/lib/api/browser-request';
import type { AdminCategory } from './admin-types';
import { ListStatus } from './list-status';
import { ProductFilters } from './product-filters';
import { ProductsTable } from './products-table';
import { useProductList, type ProductQuery } from './use-product-list';

const FIRST: ProductQuery = { q: '', category: '', archived: '', page: 1 };

/** Every product, active and archived, with search and filters (docs/SCREENS.md section 7). */
export function ProductsScreen() {
  const [query, setQuery] = useState<ProductQuery>(FIRST);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const list = useProductList(query);

  useEffect(() => {
    void apiRequest<AdminCategory[]>('GET', '/api/v1/admin/categories').then(
      (result) => result.ok && setCategories(result.data),
    );
  }, []);

  const filtered = query.q || query.category || query.archived;
  return (
    <section aria-labelledby="products-heading" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 id="products-heading">Products</h1>
        <Button asChild variant="primary">
          <Link href="/admin/products/new">Add a product</Link>
        </Button>
      </div>
      <ProductFilters
        query={query}
        categories={categories}
        onChange={(next) => setQuery({ ...next, page: 1 })}
      />
      <ListStatus
        error={list.error}
        loading={list.loading}
        count={list.items.length}
        onRetry={() => void list.reload()}
        empty={
          filtered ? (
            <EmptyState message="No products match." />
          ) : (
            <EmptyState
              message="Add your first product."
              action={{ label: 'Add a product', href: '/admin/products/new' }}
            />
          )
        }
      />
      {list.items.length > 0 ? (
        <ProductsTable products={list.items} onChanged={() => void list.reload()} />
      ) : null}
      <ProductPages
        page={query.page}
        pageCount={list.pageCount}
        onPage={(page) => setQuery({ ...query, page })}
      />
    </section>
  );
}
