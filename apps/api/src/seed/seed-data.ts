import { readFile } from 'node:fs/promises';
import { z } from 'zod';

const imageSchema = z.object({
  file: z.string().regex(/^images\/[\w-]+\.(jpg|png|webp)$/),
  alt: z.string().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

const productSchema = z.object({
  sku: z.string().min(1),
  slug: z.string().min(1),
  name: z.string().min(1),
  brand: z.string().min(1),
  category: z.string().min(1),
  description: z.string().min(1),
  boxAge: z.number().int(),
  minPlayers: z.number().int(),
  maxPlayers: z.number().int(),
  playTimeMin: z.number().int(),
  playTimeMax: z.number().int(),
  priceMinor: z.number().int(),
  stock: z.number().int(),
  hasSmallParts: z.boolean(),
  gtin: z.string().optional(),
  countryOfOrigin: z.string().optional(),
  images: z.array(imageSchema).min(1),
});

const fileSchema = z.object({ products: z.array(productSchema).min(1) });

export type SeedProduct = z.infer<typeof productSchema>;

/** The four shop categories, with the wording from docs/CONTENT.md section 3. */
export const SEED_CATEGORIES = [
  {
    slug: 'board-games',
    name: 'Board and card games',
    description: 'Games for the table, from first matching games to long family evenings.',
  },
  {
    slug: 'puzzles',
    name: 'Puzzles',
    description: 'Jigsaws and picture puzzles, from a few big pieces to hundreds of small ones.',
  },
  {
    slug: 'building-science',
    name: 'Building and science',
    description: 'Kits to build, test and take apart, with something to show at the end.',
  },
  {
    slug: 'art-pretend-play',
    name: 'Art and pretend play',
    description: 'Things to make, draw and act out.',
  },
] as const;

/** Reads and checks `seed/products.json`, so a typo stops the seed before anything is written. */
export async function loadSeedProducts(file: string): Promise<SeedProduct[]> {
  const parsed = fileSchema.safeParse(JSON.parse(await readFile(file, 'utf8')));
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new Error(
      `seed/products.json is not valid at ${first?.path.join('.')}: ${first?.message}`,
    );
  }
  const known = new Set<string>(SEED_CATEGORIES.map((category) => category.slug));
  const unknown = parsed.data.products.find((product) => !known.has(product.category));
  if (unknown)
    throw new Error(`Product ${unknown.sku} names an unknown category "${unknown.category}".`);
  return parsed.data.products;
}
