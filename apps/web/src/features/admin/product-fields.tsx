'use client';

import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/form-field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { stageNameFor, type ProductValues } from './product-form-values';
import type { AdminCategory } from './admin-types';

export interface FieldsProps {
  values: ProductValues;
  errors: Record<string, string>;
  set: <K extends keyof ProductValues>(field: K, value: ProductValues[K]) => void;
}

const err = (errors: Record<string, string>, field: string) =>
  errors[field] ? { error: errors[field] } : {};

/** Name, brand, SKU, barcode, country, description and category. */
export function IdentityFields({
  values,
  errors,
  set,
  categories,
}: FieldsProps & { categories: AdminCategory[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <FormField label="Name" {...err(errors, 'name')}>
        {(c) => <Input {...c} value={values.name} onChange={(e) => set('name', e.target.value)} />}
      </FormField>
      <FormField label="Brand" {...err(errors, 'brand')}>
        {(c) => (
          <Input {...c} value={values.brand} onChange={(e) => set('brand', e.target.value)} />
        )}
      </FormField>
      <FormField label="SKU" {...err(errors, 'sku')}>
        {(c) => <Input {...c} value={values.sku} onChange={(e) => set('sku', e.target.value)} />}
      </FormField>
      <FormField label="Barcode (optional)" hint="8, 12, 13 or 14 digits." {...err(errors, 'gtin')}>
        {(c) => (
          <Input
            {...c}
            inputMode="numeric"
            value={values.gtin}
            onChange={(e) => set('gtin', e.target.value)}
          />
        )}
      </FormField>
      <FormField
        label="Country of origin"
        hint="Two letters, such as IN."
        {...err(errors, 'countryOfOrigin')}
      >
        {(c) => (
          <Input
            {...c}
            maxLength={2}
            value={values.countryOfOrigin}
            onChange={(e) => set('countryOfOrigin', e.target.value.toUpperCase())}
          />
        )}
      </FormField>
      <FormField label="Category" {...err(errors, 'categoryId')}>
        {(c) => (
          <Select
            {...c}
            value={values.categoryId}
            onValueChange={(categoryId) => set('categoryId', categoryId)}
            placeholder="Choose a category"
            options={categories.map((category) => ({ value: category.id, label: category.name }))}
          />
        )}
      </FormField>
      <div className="md:col-span-2">
        <FormField label="Description" {...err(errors, 'description')}>
          {(c) => (
            <Textarea
              {...c}
              rows={5}
              value={values.description}
              onChange={(e) => set('description', e.target.value)}
            />
          )}
        </FormField>
      </div>
    </div>
  );
}

/** Age on the box (with the stage it files under), players, play time, price, stock and small parts. */
export function DetailFields({
  values,
  errors,
  set,
  heldUnits = 0,
}: FieldsProps & { heldUnits?: number }) {
  const stage = stageNameFor(values.boxAge);
  const number = (field: keyof ProductValues, label: string, hint?: string) => (
    <FormField label={label} {...(hint ? { hint } : {})} {...err(errors, field)}>
      {(c) => (
        <Input
          {...c}
          inputMode="decimal"
          value={String(values[field])}
          onChange={(e) => set(field, e.target.value as never)}
        />
      )}
    </FormField>
  );
  return (
    <div className="grid gap-4 md:grid-cols-4">
      {number(
        'boxAge',
        'Age on the box',
        stage ? `Goes under ${stage}.` : 'The age printed on the box.',
      )}
      {number('minPlayers', 'Fewest players')}
      {number('maxPlayers', 'Most players')}
      {number('playTimeMin', 'Shortest play (minutes)')}
      {number('playTimeMax', 'Longest play (minutes)')}
      {number('priceRupees', 'Price (₹)')}
      {number(
        'stock',
        'Stock',
        heldUnits > 0
          ? `${heldUnits} being paid for right now. They come out of this stock if the payments go through.`
          : undefined,
      )}
      <label className="flex min-h-11 items-center gap-3 self-end">
        <input
          type="checkbox"
          className="size-5 accent-ink"
          checked={values.hasSmallParts}
          onChange={(e) => set('hasSmallParts', e.target.checked)}
        />
        <span className="font-semibold">Has small parts</span>
      </label>
    </div>
  );
}
