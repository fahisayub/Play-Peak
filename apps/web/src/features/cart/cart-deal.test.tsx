// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SuggestionsData } from '@/features/deal/deal-types';
import { CartScreen } from './cart-screen';
import type { CartData, CartLineData } from './cart-types';

const setCartQuantity = vi.fn();
const readCart = vi.fn();
const removeFromCart = vi.fn();
const readSuggestions = vi.fn();
const track = vi.fn();

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock('sonner', () => ({ toast: vi.fn() }));
vi.mock('@/lib/analytics/analytics-runtime', () => ({ track: (event: unknown) => track(event) }));
vi.mock('./cart-requests', () => ({
  setCartQuantity: (...a: unknown[]) => setCartQuantity(...a),
  readCart: () => readCart(),
  removeFromCart: (...a: unknown[]) => removeFromCart(...a),
  clearCart: vi.fn(),
}));
vi.mock('@/features/deal/deal-requests', () => ({ readSuggestions: () => readSuggestions() }));

const game = (id: string, name: string, over: Partial<CartLineData> = {}): CartLineData => ({
  productId: id,
  name,
  slug: id,
  imageUrl: null,
  quantity: 1,
  priceMinor: 50000,
  priceSeenMinor: 50000,
  lineTotalMinor: 50000,
  discountMinor: 0,
  inDeal: true,
  stock: 9,
  hasSmallParts: false,
  problems: [],
  ...over,
});

/** A cart priced the way the shop does it: 10% off when two board games are in. */
function cartOf(items: CartLineData[]): CartData {
  const units = items.filter((l) => l.inDeal).reduce((sum, l) => sum + l.quantity, 0);
  const subtotalMinor = items.reduce((sum, l) => sum + l.lineTotalMinor, 0);
  const discountMinor = units >= 2 ? Math.round(subtotalMinor / 10) : 0;
  return {
    items: items.map((l) => ({
      ...l,
      discountMinor: units >= 2 ? Math.round(l.lineTotalMinor / 10) : 0,
    })),
    subtotalMinor,
    discountMinor,
    totalMinor: subtotalMinor - discountMinor,
    deals: [
      {
        id: 'bundle-board-games',
        label: 'Bundle deal',
        percentOff: 10,
        eligibleUnits: units,
        minUnits: 2,
        applied: units >= 2,
        savedMinor: discountMinor,
      },
    ],
    currency: 'INR',
    canCheckout: true,
  };
}

const suggestions: SuggestionsData = {
  forName: 'River Race',
  items: [
    {
      id: 's1',
      slug: 'trail-tales',
      name: 'Trail Tales',
      imageUrl: null,
      priceMinor: 60000,
      minAge: 8,
      minPlayers: 2,
      maxPlayers: 4,
      savingMinor: 11000,
      match: 'age_and_players',
    },
    {
      id: 's2',
      slug: 'summit-dash',
      name: 'Summit Dash',
      imageUrl: null,
      priceMinor: 40000,
      minAge: 5,
      minPlayers: 2,
      maxPlayers: 6,
      savingMinor: 9000,
      match: 'players',
    },
  ],
};

beforeEach(() => {
  for (const fn of [setCartQuantity, readCart, removeFromCart, readSuggestions, track])
    fn.mockReset();
  readSuggestions.mockResolvedValue({ ok: true, data: suggestions });
});
afterEach(cleanup);

describe('bundle deal in the cart', () => {
  it('invites a shopper with one board game to add a second, and adds nothing by itself', async () => {
    render(<CartScreen initial={cartOf([game('p1', 'River Race')])} />);
    expect(screen.getByRole('heading', { name: 'Add one more board game, save 10%' })).toBeTruthy();
    expect(screen.getByText(/You have 1 of 2/)).toBeTruthy();
    expect(await screen.findByRole('heading', { name: 'Plays well with River Race' })).toBeTruthy();
    expect(screen.getByText('Ages 8+, 2 to 4 players')).toBeTruthy();
    expect(screen.getByText('Same age group and player count')).toBeTruthy();
    expect(screen.getByText('Same player count')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Add, save ₹110: Trail Tales/ })).toBeTruthy();
    expect(setCartQuantity).not.toHaveBeenCalled();
    expect(track).toHaveBeenCalledWith({ name: 'deal_prompt_shown', deal: 'bundle-board-games' });
    expect(screen.getByRole('link', { name: 'See all board games' }).getAttribute('href')).toBe(
      '/category/board-games',
    );
  });

  it('adds one copy of the suggested game only when it is tapped, then shows the deal', async () => {
    setCartQuantity.mockResolvedValue({
      ok: true,
      data: cartOf([
        game('p1', 'River Race'),
        game('s1', 'Trail Tales', { priceMinor: 60000, lineTotalMinor: 60000 }),
      ]),
    });
    render(<CartScreen initial={cartOf([game('p1', 'River Race')])} />);
    await userEvent.click(
      await screen.findByRole('button', { name: /Add, save ₹110: Trail Tales/ }),
    );
    expect(setCartQuantity).toHaveBeenCalledWith('s1', 1);
    expect(track).toHaveBeenCalledWith({ name: 'deal_suggestion_added', product: 'trail-tales' });
    expect(
      await screen.findByRole('heading', {
        name: 'Bundle deal applied: 10% off your 2 board games.',
      }),
    ).toBeTruthy();
    expect(screen.getByText('You save ₹110.')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Add one more board game, save 10%' })).toBeNull();
  });

  it('still says what to do when the suggestions cannot be loaded, and shows no error', async () => {
    readSuggestions.mockResolvedValue({ ok: false, status: 500, code: 'X', message: 'broken' });
    render(<CartScreen initial={cartOf([game('p1', 'River Race')])} />);
    expect(screen.getByText(/You have 1 of 2/)).toBeTruthy();
    await waitFor(() => expect(readSuggestions).toHaveBeenCalled());
    expect(screen.queryByText('broken')).toBeNull();
    expect(screen.getByRole('link', { name: 'See all board games' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: /Plays well with/ })).toBeNull();
  });

  it('shows the discount on the lines and in the summary when two board games are in', () => {
    render(
      <CartScreen
        initial={cartOf([
          game('p1', 'River Race'),
          game('p2', 'Trail Tales', { priceMinor: 60000, lineTotalMinor: 60000 }),
        ])}
      />,
    );
    expect(screen.getByText('Bundle deal applied: 10% off your 2 board games.')).toBeTruthy();
    expect(screen.getByText('Bundle deal (10% off board games)')).toBeTruthy();
    const summary = screen.getByRole('complementary');
    expect(within(summary).getByText('Subtotal')).toBeTruthy();
    expect(within(summary).getByText('Total')).toBeTruthy();
    expect(summary.textContent).toContain('₹1,100');
    expect(summary.textContent).toContain('₹990');
    expect(screen.getAllByText(/Bundle deal/).length).toBeGreaterThan(2);
    expect(readSuggestions).not.toHaveBeenCalled();
  });

  it('says nothing about the deal to a shopper with no board game', () => {
    render(<CartScreen initial={cartOf([game('p9', 'Marble Run', { inDeal: false })])} />);
    expect(screen.queryByText(/Bundle deal/)).toBeNull();
    expect(screen.queryByText(/You have 1 of 2/)).toBeNull();
    expect(readSuggestions).not.toHaveBeenCalled();
  });

  it('says plainly that the deal no longer applies when a removal ends it', async () => {
    const both = cartOf([game('p1', 'River Race'), game('p2', 'Trail Tales')]);
    removeFromCart.mockResolvedValue({ ok: true, data: cartOf([game('p1', 'River Race')]) });
    render(<CartScreen initial={both} />);
    await userEvent.click(screen.getAllByRole('button', { name: /Remove/ })[1]!);
    expect(
      await screen.findAllByText(
        'The bundle deal no longer applies. Add one more board game to get it back.',
      ),
    ).not.toHaveLength(0);
    expect(screen.getByRole('heading', { name: 'Add one more board game, save 10%' })).toBeTruthy();
  });
});
