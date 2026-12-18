import { createProductBody, DEFAULT_COUNTRY, stageForBoxAge } from '@playpeak/shared';
import type { AdminPicture, AdminProduct } from './product-types';

/** What the person has typed: all text, as in the browser. `toBody` turns it into what the API takes. */
export interface ProductValues {
  name: string;
  brand: string;
  sku: string;
  gtin: string;
  countryOfOrigin: string;
  description: string;
  categoryId: string;
  boxAge: string;
  minPlayers: string;
  maxPlayers: string;
  playTimeMin: string;
  playTimeMax: string;
  priceRupees: string;
  stock: string;
  hasSmallParts: boolean;
}

export const EMPTY_VALUES: ProductValues = {
  name: '',
  brand: '',
  sku: '',
  gtin: '',
  countryOfOrigin: DEFAULT_COUNTRY,
  description: '',
  categoryId: '',
  boxAge: '',
  minPlayers: '',
  maxPlayers: '',
  playTimeMin: '',
  playTimeMax: '',
  priceRupees: '',
  stock: '',
  hasSmallParts: false,
};

/** 49900 paise becomes "499", and 49950 becomes "499.50". */
export const rupeesFromMinor = (minor: number): string =>
  Number.isInteger(minor / 100) ? String(minor / 100) : (minor / 100).toFixed(2);

export function valuesFrom(product: AdminProduct): ProductValues {
  return {
    name: product.name,
    brand: product.brand,
    sku: product.sku,
    gtin: product.gtin ?? '',
    countryOfOrigin: product.countryOfOrigin,
    description: product.description,
    categoryId: product.categoryId,
    boxAge: String(product.boxAge),
    minPlayers: String(product.minPlayers),
    maxPlayers: String(product.maxPlayers),
    playTimeMin: String(product.playTimeMin),
    playTimeMax: String(product.playTimeMax),
    priceRupees: rupeesFromMinor(product.priceMinor),
    stock: String(product.stock),
    hasSmallParts: product.hasSmallParts,
  };
}

/** A blank box is `undefined`, so the shared schema says "Enter ..." rather than reading it as 0. */
const whole = (text: string): number | undefined =>
  text.trim() === '' ? undefined : Number(text.trim());

/** Rupees to paise, rounded, so "499.50" is exactly 49950. */
const toMinor = (text: string): number | undefined => {
  const rupees = whole(text);
  return rupees === undefined ? undefined : Math.round(rupees * 100);
};

export const stageNameFor = (boxAge: string): string | null => {
  const age = whole(boxAge);
  return age && Number.isInteger(age) && age >= 1 && age <= 12 ? stageForBoxAge(age).name : null;
};

export interface BodyResult {
  body: ReturnType<typeof createProductBody.parse> | null;
  errors: Record<string, string>;
}

/** Checks the form with the same schema the API uses, and names the first problem of each field. */
export function toBody(values: ProductValues, pictures: AdminPicture[]): BodyResult {
  const parsed = createProductBody.safeParse({
    name: values.name,
    brand: values.brand,
    sku: values.sku,
    gtin: values.gtin,
    countryOfOrigin: values.countryOfOrigin,
    description: values.description,
    categoryId: values.categoryId,
    boxAge: whole(values.boxAge),
    minPlayers: whole(values.minPlayers),
    maxPlayers: whole(values.maxPlayers),
    playTimeMin: whole(values.playTimeMin),
    playTimeMax: whole(values.playTimeMax),
    priceMinor: toMinor(values.priceRupees),
    stock: whole(values.stock),
    hasSmallParts: values.hasSmallParts,
    // A new picture is described by the product's name, as the design asks.
    images: pictures.map(({ key, alt }) => ({ key, alt: alt || values.name.trim() })),
  });
  if (parsed.success) return { body: parsed.data, errors: {} };
  const errors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const field = String(issue.path[0] ?? 'form');
    errors[field] ??= issue.message;
  }
  // The form calls the price "priceRupees".
  if (errors.priceMinor) errors.priceRupees = errors.priceMinor;
  return { body: null, errors };
}

/** Units shoppers are paying for right now, shown under Stock. A product not yet saved has none. */
export const heldOf = (product?: AdminProduct): number => product?.heldUnits ?? 0;
