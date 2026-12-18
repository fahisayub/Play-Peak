// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CartData } from '@/features/cart/cart-types';
import { CheckoutScreen } from '@/features/checkout/checkout-screen';

const push = vi.fn();
const placeOrder = vi.fn();

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock('@/features/checkout/checkout-requests', () => ({
  placeOrder: (input: unknown) => placeOrder(input),
}));

const cart: CartData = {
  items: [
    {
      productId: 'p1',
      name: 'River Race',
      slug: 'river-race',
      imageUrl: null,
      quantity: 1,
      priceMinor: 100000,
      priceSeenMinor: 100000,
      lineTotalMinor: 100000,
      discountMinor: 0,
      inDeal: false,
      stock: 9,
      hasSmallParts: false,
      problems: [],
    },
  ],
  subtotalMinor: 100000,
  discountMinor: 0,
  totalMinor: 100000,
  deals: [],
  currency: 'INR',
  canCheckout: true,
};
const address = {
  id: 'a1',
  name: 'Asha',
  phone: '+919876543210',
  line: '12 Lake Road',
  city: 'Kochi',
  state: 'Kerala',
  pin: '682001',
  country: 'IN',
};
const providers = [{ id: 'fake', label: 'Test payment', mode: 'demo' as const }];

const show = () =>
  render(<CheckoutScreen cart={cart} addresses={[address]} providers={providers} />);
const tick = () => userEvent.click(screen.getByRole('checkbox', { name: /Add gift wrap/ }));
const payButton = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
const message = () => screen.getByRole('textbox', { name: /Your message/ }) as HTMLTextAreaElement;

beforeEach(() => {
  push.mockReset();
  placeOrder.mockReset();
  placeOrder.mockResolvedValue({ ok: true, data: { status: 'completed', order: { id: 'o1' } } });
});
afterEach(cleanup);

describe('gift options at checkout (GIFT-1, GIFT-2)', () => {
  it('starts unticked, with the price in the label and nothing added', () => {
    show();
    const box = screen.getByRole('checkbox', { name: /^Add gift wrap, ₹49/ }) as HTMLInputElement;
    expect(box.checked).toBe(false);
    expect(screen.queryByRole('radio', { name: /Classic Kraft/ })).toBeNull();
    expect(screen.queryByRole('textbox', { name: /Your message/ })).toBeNull();
    expect(screen.queryByText('Gift wrap')).toBeNull();
    expect(payButton('Pay ₹1,000').disabled).toBe(false);
  });

  it('shows three styles and the message box when ticked, and wants a style before paying', async () => {
    show();
    await tick();
    for (const name of ['Classic Kraft', 'Party Pop', 'Mountain Peak'])
      expect(screen.getByRole('radio', { name: new RegExp(name) })).toBeTruthy();
    expect(screen.getAllByText('Example photo')).toHaveLength(3);
    expect(message()).toBeTruthy();
    expect(payButton('Pay ₹1,049').disabled).toBe(true);
    expect(screen.getByText('Choose a gift wrap style, or untick gift wrap.')).toBeTruthy();
    await userEvent.click(screen.getByRole('radio', { name: /Mountain Peak/ }));
    expect(payButton('Pay ₹1,049').disabled).toBe(false);
    expect(screen.queryByText('Choose a gift wrap style, or untick gift wrap.')).toBeNull();
  });

  it('shows the wrap in the summary and sends the style, the message and the total with the wrap', async () => {
    show();
    await tick();
    await userEvent.click(screen.getByRole('radio', { name: /Mountain Peak/ }));
    await userEvent.type(message(), 'Enjoy!');
    const summary = screen.getByRole('region', { name: 'Order summary' });
    expect(within(summary).getByText('Gift wrap')).toBeTruthy();
    expect(summary.textContent).toContain('₹49');
    await userEvent.click(payButton('Pay ₹1,049'));
    expect(placeOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        expectedTotalMinor: 104900,
        gift: { style: 'peak', message: 'Enjoy!' },
      }),
    );
    await waitFor(() => expect(push).toHaveBeenCalledWith('/checkout/confirmation/o1'));
  });

  it('sends no gift and the old total when the box is unticked again', async () => {
    show();
    await tick();
    await userEvent.click(screen.getByRole('radio', { name: /Party Pop/ }));
    await userEvent.type(message(), 'Not this time');
    await tick();
    expect(screen.queryByText('Gift wrap')).toBeNull();
    await userEvent.click(payButton('Pay ₹1,000'));
    const sent = placeOrder.mock.calls[0]![0];
    expect(sent.expectedTotalMinor).toBe(100000);
    expect(sent.gift).toBeUndefined();
  });

  it('sends a wrap with no message when the box is left empty', async () => {
    show();
    await tick();
    await userEvent.click(screen.getByRole('radio', { name: /Classic Kraft/ }));
    await userEvent.click(payButton('Pay ₹1,049'));
    expect(placeOrder.mock.calls[0]![0].gift).toEqual({ style: 'kraft' });
  });
});

describe('the message (GIFT-3, GIFT-8)', () => {
  it('counts characters and previews the words as they are typed', async () => {
    show();
    await tick();
    expect(screen.getByText('0 of 150 characters')).toBeTruthy();
    expect(screen.getByText('Your words will show here.')).toBeTruthy();
    await userEvent.type(message(), 'Happy birthday');
    expect(screen.getByText('14 of 150 characters')).toBeTruthy();
    expect(screen.getByTestId('gift-card-preview').textContent).toBe('Happy birthday');
  });

  it('cuts a long paste to 150 characters and turns line breaks into spaces', async () => {
    show();
    await tick();
    fireEvent.change(message(), { target: { value: `${'a'.repeat(100)}\n${'b'.repeat(100)}` } });
    expect(screen.getByText('150 of 150 characters')).toBeTruthy();
    expect(message().value).toHaveLength(150);
    expect(message().value).not.toContain('\n');
    expect(message().value.charAt(100)).toBe(' ');
  });

  it('counts an emoji as one character and never splits it', async () => {
    show();
    await tick();
    fireEvent.change(message(), { target: { value: '🎉'.repeat(160) } });
    expect(screen.getByText('150 of 150 characters')).toBeTruthy();
    expect(Array.from(message().value)).toHaveLength(150);
  });

  it('shows markup as plain words in the preview', async () => {
    show();
    await tick();
    fireEvent.change(message(), { target: { value: '<img src=x onerror=alert(1)> hi' } });
    const preview = screen.getByTestId('gift-card-preview');
    expect(preview.textContent).toBe('<img src=x onerror=alert(1)> hi');
    expect(preview.querySelector('img')).toBeNull();
  });

  it('does not add a new line when Enter is pressed', async () => {
    show();
    await tick();
    await userEvent.type(message(), 'one{Enter}two');
    expect(message().value).toBe('onetwo');
  });

  it('speaks the limit only near the end', async () => {
    show();
    await tick();
    const status = () =>
      screen
        .getAllByRole('status')
        .map((node) => node.textContent)
        .join('');
    fireEvent.change(message(), { target: { value: 'a'.repeat(40) } });
    expect(status()).not.toContain('left');
    fireEvent.change(message(), { target: { value: 'a'.repeat(135) } });
    expect(status()).toContain('15 characters left.');
    fireEvent.change(message(), { target: { value: 'a'.repeat(150) } });
    expect(status()).toContain('150 character limit');
  });
});

describe('example photos (GIFT-7)', () => {
  const open = async (name: RegExp) => {
    show();
    await tick();
    await userEvent.click(screen.getByRole('button', { name }));
    return screen.getByRole('dialog');
  };

  it('opens four captioned photos, each labelled as an example', async () => {
    const dialog = await open(/See examples: Mountain Peak/);
    expect(within(dialog).getByText('Mountain Peak: example photos')).toBeTruthy();
    const seen: string[] = [];
    for (let step = 0; step < 4; step++) {
      const img = dialog.querySelector('img')!;
      expect(img.getAttribute('alt')?.length).toBeGreaterThan(10);
      expect(within(dialog).getByText('Example photo')).toBeTruthy();
      expect(dialog.querySelector('figcaption')?.textContent?.length).toBeGreaterThan(10);
      seen.push(img.getAttribute('src')!);
      await userEvent.click(within(dialog).getByRole('button', { name: 'Next photo' }));
    }
    expect(new Set(seen).size).toBe(4);
    expect(seen[0]).toBe('/gift-wrap/peak-1.jpg');
    expect(within(dialog).getByText('1 of 4')).toBeTruthy();
  });

  it('moves with the arrow keys and Previous', async () => {
    const dialog = await open(/See examples: Classic Kraft/);
    fireEvent.keyDown(dialog, { key: 'ArrowRight' });
    expect(within(dialog).getByText('2 of 4')).toBeTruthy();
    fireEvent.keyDown(dialog, { key: 'ArrowLeft' });
    expect(within(dialog).getByText('1 of 4')).toBeTruthy();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Previous photo' }));
    expect(within(dialog).getByText('4 of 4')).toBeTruthy();
  });

  it('says what the wrap is not', async () => {
    const dialog = await open(/See examples: Party Pop/);
    expect(within(dialog).getByText('Good to know')).toBeTruthy();
    expect(dialog.textContent).toContain('plain shipping carton');
    expect(dialog.textContent).toContain('The photos are examples');
  });

  it('chooses the style from the dialog and closes it', async () => {
    const dialog = await open(/See examples: Party Pop/);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Choose Party Pop' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect((screen.getByRole('radio', { name: /Party Pop/ }) as HTMLInputElement).checked).toBe(
      true,
    );
  });

  it('closes with Escape and gives the page back', async () => {
    await open(/See examples: Mountain Peak/);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
