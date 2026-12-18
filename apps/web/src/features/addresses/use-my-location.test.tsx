// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AddressForm } from './address-form';
import { UseMyLocation } from './use-my-location';

const locateAddress = vi.fn();
vi.mock('./address-requests', () => ({
  locateAddress: (point: unknown) => locateAddress(point),
  addAddress: vi.fn(),
  changeAddress: vi.fn(),
}));

const getCurrentPosition = vi.fn();

function allow(lat = 12.97, lng = 77.59) {
  getCurrentPosition.mockImplementation((ok: (p: unknown) => void) =>
    ok({ coords: { latitude: lat, longitude: lng } }),
  );
}
function refuse(code: number) {
  getCurrentPosition.mockImplementation((_ok: unknown, fail: (e: { code: number }) => void) =>
    fail({ code }),
  );
}

beforeEach(() => {
  Object.defineProperty(navigator, 'geolocation', {
    value: { getCurrentPosition },
    configurable: true,
  });
  Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  Reflect.deleteProperty(navigator, 'geolocation');
});

const textOf = (element: HTMLElement) => element.textContent ?? '';
const isOff = (element: HTMLElement) => (element as HTMLButtonElement).disabled;
const valueOf = (element: HTMLElement) => (element as HTMLInputElement).value;

const press = () => userEvent.click(screen.getByRole('button', { name: 'Use my location' }));

describe('Use my location', () => {
  it('credits the lookup service and the map data, as their terms ask (LOC-14)', () => {
    render(<UseMyLocation onFound={vi.fn()} />);
    const service = screen.getByRole('link', { name: 'LocationIQ.com' });
    const data = screen.getByRole('link', { name: 'OpenStreetMap contributors' });
    expect(service.getAttribute('href')).toBe('https://locationiq.com');
    expect(data.getAttribute('href')).toBe('https://www.openstreetmap.org/copyright');
  });

  it('asks the browser for nothing until the button is pressed', () => {
    render(<UseMyLocation onFound={vi.fn()} />);
    expect(isOff(screen.getByRole('button', { name: 'Use my location' }))).toBe(false);
    expect(getCurrentPosition).not.toHaveBeenCalled();
    expect(locateAddress).not.toHaveBeenCalled();
  });

  it('is not shown when the browser has no location feature', () => {
    Reflect.deleteProperty(navigator, 'geolocation');
    render(<UseMyLocation onFound={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Use my location' })).toBeNull();
  });

  it('is not shown on a page that is not secure, where the browser would refuse anyway', () => {
    Object.defineProperty(window, 'isSecureContext', { value: false, configurable: true });
    render(<UseMyLocation onFound={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Use my location' })).toBeNull();
  });

  it('sends the position to the shop, hands back the answer and says what was filled', async () => {
    allow(12.9797, 77.5907);
    locateAddress.mockResolvedValue({
      ok: true,
      data: { city: 'Bengaluru', state: 'Karnataka', pin: '560001' },
    });
    const onFound = vi.fn();
    render(<UseMyLocation onFound={onFound} />);
    await press();
    expect(textOf(await screen.findByRole('status'))).toMatch(
      'Filled in Bengaluru, Karnataka 560001. Please check them before saving.',
    );
    expect(locateAddress).toHaveBeenCalledWith({ lat: 12.9797, lng: 77.5907 });
    expect(onFound).toHaveBeenCalledWith({ city: 'Bengaluru', state: 'Karnataka', pin: '560001' });
    expect(isOff(screen.getByRole('button', { name: 'Use my location' }))).toBe(false);
  });

  it('shows the button as busy and off while it works, so it cannot be pressed twice', async () => {
    allow();
    let finish: (value: unknown) => void = () => undefined;
    locateAddress.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    render(<UseMyLocation onFound={vi.fn()} />);
    await press();
    const busy = await screen.findByRole('button', { name: 'Finding your location' });
    expect(isOff(busy)).toBe(true);
    finish({ ok: true, data: { city: 'Pune', state: null, pin: null } });
    expect(isOff(await screen.findByRole('button', { name: 'Use my location' }))).toBe(false);
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
  });

  it.each([
    [1, /blocked for this site/],
    [2, /could not find where you are/],
    [3, /took too long/],
  ])('explains a refusal or failure (code %i) and never calls the shop', async (code, words) => {
    refuse(code);
    const onFound = vi.fn();
    render(<UseMyLocation onFound={onFound} />);
    await press();
    expect(textOf(await screen.findByRole('status'))).toMatch(words);
    expect(locateAddress).not.toHaveBeenCalled();
    expect(onFound).not.toHaveBeenCalled();
    expect(isOff(screen.getByRole('button', { name: 'Use my location' }))).toBe(false);
  });

  it("shows the shop's own message when the lookup fails, and fills nothing", async () => {
    allow();
    locateAddress.mockResolvedValue({
      ok: false,
      status: 503,
      code: 'LOOKUP_UNAVAILABLE',
      message: "Location lookup isn't available right now. Please type your city and PIN code.",
    });
    const onFound = vi.fn();
    render(<UseMyLocation onFound={onFound} />);
    await press();
    expect(textOf(await screen.findByRole('status'))).toMatch("isn't available right now");
    expect(onFound).not.toHaveBeenCalled();
  });

  it('drops an answer that arrives after the form has gone', async () => {
    allow();
    let finish: (value: unknown) => void = () => undefined;
    locateAddress.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const onFound = vi.fn();
    const { unmount } = render(<UseMyLocation onFound={onFound} />);
    await press();
    await waitFor(() => expect(locateAddress).toHaveBeenCalled());
    unmount();
    finish({ ok: true, data: { city: 'Pune', state: 'Maharashtra', pin: '411001' } });
    await Promise.resolve();
    expect(onFound).not.toHaveBeenCalled();
  });
});

describe('Use my location inside the address form', () => {
  it('fills city, state and PIN, leaves every other field alone, and lets the person edit', async () => {
    allow();
    locateAddress.mockResolvedValue({
      ok: true,
      data: { city: 'Bengaluru', state: 'Karnataka', pin: '560001' },
    });
    render(<AddressForm onSaved={vi.fn()} />);
    await userEvent.type(screen.getByLabelText('Full name'), 'Asha Rao');
    await userEvent.type(screen.getByLabelText('Address'), '12 Lake Road');
    await press();
    await waitFor(() => expect(valueOf(screen.getByLabelText('City'))).toBe('Bengaluru'));
    expect(valueOf(screen.getByLabelText('PIN code'))).toBe('560001');
    expect(textOf(screen.getByRole('combobox', { name: 'State' }))).toMatch('Karnataka');
    expect(valueOf(screen.getByLabelText('Full name'))).toBe('Asha Rao');
    expect(valueOf(screen.getByLabelText('Address'))).toBe('12 Lake Road');
    await userEvent.clear(screen.getByLabelText('City'));
    await userEvent.type(screen.getByLabelText('City'), 'Bangalore');
    expect(valueOf(screen.getByLabelText('City'))).toBe('Bangalore');
  });

  it('keeps what was typed for a part the map could not find', async () => {
    allow();
    locateAddress.mockResolvedValue({
      ok: true,
      data: { city: 'Kochi', state: 'Kerala', pin: null },
    });
    render(<AddressForm onSaved={vi.fn()} />);
    await userEvent.type(screen.getByLabelText('PIN code'), '682001');
    await press();
    await waitFor(() => expect(valueOf(screen.getByLabelText('City'))).toBe('Kochi'));
    expect(valueOf(screen.getByLabelText('PIN code'))).toBe('682001');
    expect(textOf(screen.getByRole('status'))).toMatch('We could not find the PIN code');
  });
});
