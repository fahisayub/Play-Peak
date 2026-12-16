'use client';

import { useEffect, useState } from 'react';
import { InlineError } from '@/components/inline-error';
import { Skeleton } from '@/components/ui/skeleton';
import { apiRequest } from '@/lib/api/browser-request';
import type { AdminCategory } from './admin-types';
import { ProductForm } from './product-form';
import type { AdminProduct } from './product-types';

/** Loads the categories (and the product, when editing) before showing the form. */
export function ProductFormScreen({ id }: { id?: string }) {
  const [categories, setCategories] = useState<AdminCategory[] | null>(null);
  const [product, setProduct] = useState<AdminProduct | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const [cats, found] = await Promise.all([
        apiRequest<AdminCategory[]>('GET', '/api/v1/admin/categories'),
        id ? apiRequest<AdminProduct>('GET', `/api/v1/admin/products/${id}`) : null,
      ]);
      if (!cats.ok) return setError(cats.message);
      if (found && !found.ok) return setError(found.message);
      setCategories(cats.data);
      if (found?.ok) setProduct(found.data);
    }
    void load();
  }, [id]);

  if (error) return <InlineError message={error} />;
  if (!categories || (id && !product)) return <Skeleton className="h-96" />;
  return (
    <section aria-labelledby="product-heading" className="flex flex-col gap-6">
      <h1 id="product-heading">{product ? 'Edit product' : 'Add a product'}</h1>
      <ProductForm {...(product ? { product } : {})} categories={categories} />
    </section>
  );
}
