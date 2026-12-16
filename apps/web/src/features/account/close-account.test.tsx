// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CloseAccount } from './close-account';

const apiRequest = vi.fn();
const push = vi.fn();
vi.mock('@/lib/api/browser-request', () => ({ apiRequest: (...a: unknown[]) => apiRequest(...a) }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));
vi.mock('sonner', () => ({ toast: vi.fn() }));

beforeEach(() => {
  apiRequest.mockReset();
  push.mockReset();
});
afterEach(cleanup);

async function openDialog() {
  render(<CloseAccount />);
  await userEvent.click(screen.getByRole('button', { name: 'Close my account' }));
  return within(screen.getByRole('dialog'));
}

describe('close account', () => {
  it('says what goes and what stays, and needs a password before the button works', async () => {
    const dialog = await openDialog();
    expect(dialog.getByText(/reviews, cart and saved addresses are removed/i)).toBeTruthy();
    expect(dialog.getByText(/past orders are kept/i)).toBeTruthy();
    expect(
      (dialog.getByRole('button', { name: 'Close my account' }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it('keeps the dialog open and shows the message under the field when the password is wrong', async () => {
    apiRequest.mockResolvedValue({
      ok: false,
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'x',
      fields: { password: 'That password is not right.' },
    });
    const dialog = await openDialog();
    await userEvent.type(dialog.getByLabelText('Your password'), 'wrong-password');
    await userEvent.click(dialog.getByRole('button', { name: 'Close my account' }));
    expect(await dialog.findByText('That password is not right.')).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
  });

  it('sends the password and goes home when it works', async () => {
    apiRequest.mockResolvedValue({ ok: true, data: { outcome: 'closed' } });
    const dialog = await openDialog();
    await userEvent.type(dialog.getByLabelText('Your password'), 'right-password-1');
    await userEvent.click(dialog.getByRole('button', { name: 'Close my account' }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/'));
    expect(apiRequest).toHaveBeenCalledWith('POST', '/api/v1/account/close', {
      password: 'right-password-1',
    });
  });
});
