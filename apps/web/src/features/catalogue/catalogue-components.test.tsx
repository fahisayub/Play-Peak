// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Breadcrumbs } from './breadcrumbs';
import { BuyBox } from './buy-box';
import type { ProductCardData } from './catalogue-types';
import { HomePicker } from './home-picker';
import { Pagination, pageWindow } from './pagination';
import { ProductCard } from './product-card';
import { nearestHalf, Rating } from './rating';
import { SMALL_PARTS_TEXT, SmallPartsWarning } from './small-parts-warning';
import { StageBadge } from './stage-badge';

const push = vi.fn();
const toast = vi.fn();
let session: { status: string; user?: unknown } = { status: 'signed-out' };

vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock('sonner', () => ({ toast: (message: string) => toast(message) }));
vi.mock('@/features/auth/use-session', () => ({ useSession: () => session }));

const card: ProductCardData = {
  id: '1',
  slug: 'river-race',
  name: 'River Race',
  priceMinor: 69900,
  currency: 'INR',
  imageUrl: 'http://x/a.jpg',
  minAge: 5,
  minPlayers: 2,
  maxPlayers: 4,
  playTimeMin: 20,
  playTimeMax: 30,
  hasSmallParts: false,
  inStock: true,
  ratingAverage: null,
  ratingCount: 0,
  updatedAt: '2026-12-15T00:00:00.000Z',
};

beforeEach(() => {
  push.mockReset();
  toast.mockReset();
  session = { status: 'signed-out' };
});
afterEach(cleanup);

describe('badges and warnings', () => {
  it('writes the stage name and the age, in the stage colour', () => {
    const { container } = render(
      <>
        <StageBadge minAge={3} />
        <StageBadge minAge={5} />
        <StageBadge minAge={8} />
        <StageBadge minAge={12} />
      </>,
    );
    expect([...container.querySelectorAll('span')].map((el) => el.textContent)).toEqual([
      'Base Camp 3+',
      'Trail 5+',
      'Ridge 8+',
      'Summit 12+',
    ]);
    expect(container.querySelectorAll('span')[1]!.className).toContain('bg-stage-trail');
  });

  it('uses the exact small-parts wording', () => {
    render(<SmallPartsWarning />);
    expect(SMALL_PARTS_TEXT).toBe('Not for children under 3');
    expect(screen.getByText('Not for children under 3')).toBeTruthy();
  });
});

describe('rating', () => {
  it('shows nothing until there is a review', () => {
    const { container } = render(<Rating average={null} count={0} />);
    expect(container.innerHTML).toBe('');
  });

  it('says the number and count in words, with a short form for cards, and singular for one review', () => {
    render(<Rating average={4.5} count={12} />);
    expect(screen.getAllByText('4.5 out of 5, 12 reviews').length).toBeGreaterThan(0);
    cleanup();
    render(<Rating average={4.5} count={12} short />);
    expect(screen.getByText('4.5 (12)')).toBeTruthy();
    expect(screen.getByText('4.5 out of 5, 12 reviews').className).toContain('sr-only');
    cleanup();
    render(<Rating average={5} count={1} />);
    expect(screen.getAllByText('5 out of 5, 1 review').length).toBeGreaterThan(0);
  });

  it('rounds to the nearest half star', () => {
    expect([4.2, 4.3, 4.7, 4.8].map(nearestHalf)).toEqual([4, 4.5, 4.5, 5]);
  });
});

describe('product card', () => {
  it('links the whole card to the product and shows price, stage, players and play time as labelled words', () => {
    render(
      <ul>
        <ProductCard product={card} />
      </ul>,
    );
    const link = screen.getByRole('link');
    expect(link.getAttribute('href')).toBe('/products/river-race');
    expect(within(link).getByText('River Race')).toBeTruthy();
    expect(within(link).getByText('₹699')).toBeTruthy();
    expect(within(link).getByText('Trail 5+')).toBeTruthy();
    expect(within(link).getByText('Players').nextElementSibling!.textContent).toBe('2 to 4');
    expect(within(link).getByText('Play time').nextElementSibling!.textContent).toBe(
      '20 to 30 min',
    );
    expect(screen.queryByText('Out of stock')).toBeNull();
    expect(screen.queryByText(SMALL_PARTS_TEXT)).toBeNull();
    expect(link.querySelector('img')!.getAttribute('alt')).toBe('River Race');
  });

  it('marks small parts and out of stock, and shows a rating only when there is one', () => {
    render(
      <ul>
        <ProductCard
          product={{
            ...card,
            hasSmallParts: true,
            inStock: false,
            ratingAverage: 4.5,
            ratingCount: 3,
          }}
        />
      </ul>,
    );
    expect(screen.getByText(SMALL_PARTS_TEXT)).toBeTruthy();
    expect(screen.getByText('Out of stock')).toBeTruthy();
    expect(screen.getByText('4.5 (3)')).toBeTruthy();
  });

  it('shows a single player as "1" and one length of time as one number', () => {
    render(
      <ul>
        <ProductCard
          product={{ ...card, minPlayers: 1, maxPlayers: 1, playTimeMin: 15, playTimeMax: 15 }}
        />
      </ul>,
    );
    expect(screen.getByText('Players').nextElementSibling!.textContent).toBe('1');
    expect(screen.getByText('Play time').nextElementSibling!.textContent).toBe('15 min');
  });
});

describe('pagination', () => {
  it('shows up to seven slots with gaps, always the first and last page', () => {
    expect(pageWindow(1, 3)).toEqual([1, 2, 3]);
    expect(pageWindow(1, 20)).toEqual([1, 2, 'gap', 20]);
    expect(pageWindow(10, 20)).toEqual([1, 'gap', 9, 10, 11, 'gap', 20]);
    expect(pageWindow(20, 20)).toEqual([1, 'gap', 19, 20]);
  });

  it('is plain links that keep the filters, mark the current page and drop page=1', () => {
    render(<Pagination basePath="/products" filters={{ page: 2, age: 5 }} pageCount={3} />);
    const nav = screen.getByRole('navigation', { name: 'Pages' });
    expect(within(nav).getByRole('link', { name: 'Page 1' }).getAttribute('href')).toBe(
      '/products?age=5',
    );
    expect(within(nav).getByRole('link', { name: 'Page 3' }).getAttribute('href')).toBe(
      '/products?age=5&page=3',
    );
    expect(within(nav).getByRole('link', { name: 'Page 2' }).getAttribute('aria-current')).toBe(
      'page',
    );
    expect(within(nav).getByText('Previous').closest('a')!.getAttribute('rel')).toBe('prev');
    expect(within(nav).getByText('Next').closest('a')!.getAttribute('rel')).toBe('next');
  });

  it('draws nothing for a single page', () => {
    const { container } = render(
      <Pagination basePath="/products" filters={{ page: 1 }} pageCount={1} />,
    );
    expect(container.innerHTML).toBe('');
  });
});

describe('breadcrumbs', () => {
  it('links the earlier steps and marks the current page without a link', () => {
    render(
      <Breadcrumbs
        crumbs={[
          { name: 'Home', path: '/' },
          { name: 'Puzzles', path: '/category/puzzles' },
          { name: 'Map', path: '/products/map' },
        ]}
      />,
    );
    expect(screen.getByRole('link', { name: 'Puzzles' }).getAttribute('href')).toBe(
      '/category/puzzles',
    );
    expect(screen.queryByRole('link', { name: 'Map' })).toBeNull();
    expect(screen.getByText('Map').getAttribute('aria-current')).toBe('page');
  });
});

describe('home picker', () => {
  it('goes to all games when nothing is chosen, and builds the address from the choices', async () => {
    render(<HomePicker />);
    expect(screen.getByRole('link', { name: 'Show games' }).getAttribute('href')).toBe('/products');
    await userEvent.click(screen.getByRole('button', { name: /Ridge/ }));
    await userEvent.click(screen.getByRole('button', { name: '3 to 4' }));
    expect(screen.getByRole('link', { name: 'Show games' }).getAttribute('href')).toBe(
      '/products?age=8&playersMin=3&playersMax=4',
    );
    await userEvent.click(screen.getByRole('button', { name: '5 or more' }));
    expect(screen.getByRole('link', { name: 'Show games' }).getAttribute('href')).toBe(
      '/products?age=8&playersMin=5',
    );
  });

  it('lets either choice be undone, and each is optional', async () => {
    render(<HomePicker />);
    await userEvent.click(screen.getByRole('button', { name: '2' }));
    expect(screen.getByRole('link', { name: 'Show games' }).getAttribute('href')).toBe(
      '/products?playersMin=2&playersMax=2',
    );
    await userEvent.click(screen.getByRole('button', { name: '2' }));
    expect(screen.getByRole('link', { name: 'Show games' }).getAttribute('href')).toBe('/products');
    const tile = screen.getByRole('button', { name: /Summit/ });
    await userEvent.click(tile);
    expect(tile.getAttribute('aria-pressed')).toBe('true');
  });
});

describe('buy box', () => {
  it('sends a visitor to log in and back to the product', async () => {
    render(<BuyBox slug="river-race" inStock stock={9} />);
    expect(screen.getByText('You will be asked to log in first.')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
    expect(push).toHaveBeenCalledWith('/log-in?next=%2Fproducts%2Friver-race');
  });

  it('is honest that the cart is not open yet for a signed-in shopper', async () => {
    session = { status: 'signed-in', user: { id: '1' } };
    render(<BuyBox slug="river-race" inStock stock={9} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
    expect(push).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith(expect.stringContaining('next update'));
  });

  it('disables the button when out of stock, and says "Only N left" at 5 or fewer only', () => {
    const { unmount } = render(<BuyBox slug="a" inStock={false} stock={0} />);
    expect(
      (screen.getByRole('button', { name: 'Out of stock' }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(screen.queryByRole('group', { name: 'Quantity' })).toBeNull();
    unmount();
    const low = render(<BuyBox slug="a" inStock stock={3} />);
    expect(screen.getByText('Only 3 left')).toBeTruthy();
    low.unmount();
    render(<BuyBox slug="a" inStock stock={6} />);
    expect(screen.queryByText(/Only/)).toBeNull();
  });

  it('keeps the quantity between 1 and the stock, and never above 10', async () => {
    render(<BuyBox slug="a" inStock stock={2} />);
    const group = screen.getByRole('group', { name: 'Quantity' });
    const minus = within(group).getByRole('button', { name: 'One fewer' }) as HTMLButtonElement;
    const plus = within(group).getByRole('button', { name: 'One more' }) as HTMLButtonElement;
    expect(minus.disabled).toBe(true);
    await userEvent.click(plus);
    expect(group.querySelector('output')!.textContent).toBe('2');
    expect(plus.disabled).toBe(true);
    cleanup();
    render(<BuyBox slug="a" inStock stock={50} />);
    const many = screen.getByRole('group', { name: 'Quantity' });
    for (let i = 0; i < 12; i++)
      await userEvent.click(within(many).getByRole('button', { name: 'One more' }));
    expect(many.querySelector('output')!.textContent).toBe('10');
    expect(screen.getByText(/up to 10 of one game/)).toBeTruthy();
  });
});
