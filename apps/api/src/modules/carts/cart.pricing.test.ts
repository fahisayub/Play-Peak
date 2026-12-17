import { describe, expect, it } from 'vitest';
import { createBundleCategoryId } from './cart.pricing';

const category = (id: string) => ({ id, name: 'x', slug: 'board-games', description: '' });

describe('createBundleCategoryId', () => {
  it('looks the category up by its address and remembers it once found', async () => {
    const asked: string[] = [];
    const resolve = createBundleCategoryId({
      findBySlug: async (slug) => {
        asked.push(slug);
        return category('c1');
      },
    });
    expect(await resolve()).toBe('c1');
    expect(await resolve()).toBe('c1');
    expect(asked).toEqual(['board-games']);
  });

  it('does not remember a miss, so adding the category later turns the deal on', async () => {
    let found: ReturnType<typeof category> | null = null;
    const resolve = createBundleCategoryId({ findBySlug: async () => found });
    expect(await resolve()).toBeNull();
    found = category('c2');
    expect(await resolve()).toBe('c2');
  });
});
