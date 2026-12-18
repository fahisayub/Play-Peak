'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { InlineError } from '@/components/inline-error';
import { Button } from '@/components/ui/button';
import { apiRequest } from '@/lib/api/browser-request';
import type { AdminCategory } from './admin-types';
import { PicturePicker } from './picture-picker';
import { DetailFields, IdentityFields } from './product-fields';
import {
  EMPTY_VALUES,
  heldOf,
  toBody,
  valuesFrom,
  type ProductValues,
} from './product-form-values';
import type { AdminProduct } from './product-types';
import { usePictureUploads } from './use-picture-uploads';
import { useUnsavedWarning } from './use-unsaved-warning';
import { TAP_LINK } from '@/lib/tap-target';

interface ProductFormProps {
  /** The product being edited; leave out to add a new one. */
  product?: AdminProduct;
  categories: AdminCategory[];
}

/** Add or edit a product. Errors sit under their fields; leaving with unsaved changes asks first (ADM-2). */
export function ProductForm({ product, categories }: ProductFormProps) {
  const router = useRouter();
  const [values, setValues] = useState<ProductValues>(product ? valuesFrom(product) : EMPTY_VALUES);
  const uploads = usePictureUploads(product?.images ?? []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<AdminProduct | null>(product ?? null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  useUnsavedWarning(dirty);

  function set<K extends keyof ProductValues>(field: K, value: ProductValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    setDirty(true);
  }

  /** The stock moved while the form was open: take the new one as the stock read, so the next save can go through. */
  async function refreshStock(id: string) {
    const fresh = await apiRequest<AdminProduct>('GET', `/api/v1/admin/products/${id}`);
    if (fresh.ok)
      setSaved((current) => (current ? { ...current, stock: fresh.data.stock } : current));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const { body, errors: found } = toBody(values, uploads.pictures);
    setErrors(found);
    setMessage(null);
    if (!body) return setMessage('Check the fields marked below.');
    setBusy(true);
    const result = saved
      ? await apiRequest<AdminProduct>('PATCH', `/api/v1/admin/products/${saved.id}`, {
          ...body,
          version: saved.version,
          // The stock this form was opened with: a sale since then must not be undone by this save (STK-1).
          stockWas: saved.stock,
        })
      : await apiRequest<AdminProduct>('POST', '/api/v1/admin/products', body);
    setBusy(false);
    if (!result.ok) {
      setErrors(result.fields ?? {});
      if (saved && result.code === 'STALE_STOCK') await refreshStock(saved.id);
      return setMessage(result.message);
    }
    setDirty(false);
    toast('Product saved.');
    if (saved) {
      setSaved(result.data);
      set('stock', String(result.data.stock));
      setDirty(false);
    } else router.replace(`/admin/products/${result.data.id}`);
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-8">
      <IdentityFields values={values} errors={errors} set={set} categories={categories} />
      <DetailFields values={values} errors={errors} set={set} heldUnits={heldOf(product)} />
      <PicturePicker uploads={uploads} name={values.name} error={errors.images} />
      {message ? <InlineError message={message} /> : null}
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" variant="primary" loading={busy}>
          {saved ? 'Save changes' : 'Add product'}
        </Button>
        <Button asChild>
          <Link href="/admin/products">Back to products</Link>
        </Button>
        {saved && !saved.archived ? (
          <Link href={`/products/${saved.slug}`} className={`${TAP_LINK} font-semibold`}>
            View on store
          </Link>
        ) : null}
      </div>
    </form>
  );
}
