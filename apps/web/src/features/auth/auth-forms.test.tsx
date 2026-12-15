// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LogInForm } from './log-in-form';
import { SignUpForm } from './sign-up-form';

const push = vi.fn();
const refresh = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh }) }));
vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

const reply = (status: number, body: unknown) =>
  vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));

beforeEach(() => {
  push.mockReset();
  refresh.mockReset();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('log in form', () => {
  it('shows plain messages and sends nothing when the fields are empty', async () => {
    const fetchMock = reply(200, {});
    vi.stubGlobal('fetch', fetchMock);
    render(<LogInForm />);
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText('Enter an email address like name@example.com.')).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows one general message for wrong details, keeps the email, clears the password and focuses the message', async () => {
    vi.stubGlobal(
      'fetch',
      reply(401, { code: 'INVALID_EMAIL_OR_PASSWORD', message: 'Invalid email or password' }),
    );
    render(<LogInForm />);
    await userEvent.type(screen.getByLabelText('Email'), 'sam@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'wrongwrong1');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe("That email or password isn't right.");
    await waitFor(() => expect(document.activeElement).toBe(alert));
    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('sam@example.com');
    expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe('');
    expect(push).not.toHaveBeenCalled();
  });

  it('goes to the safe next address after success, and home for an unsafe one', async () => {
    vi.stubGlobal('fetch', reply(200, { user: {} }));
    const { unmount } = render(<LogInForm next="/products?age=5" />);
    await userEvent.type(screen.getByLabelText('Email'), 'sam@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'longenough1');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/products?age=5'));
    expect(refresh).toHaveBeenCalled();
    unmount();
    push.mockReset();
    render(<LogInForm next="//evil.example" />);
    await userEvent.type(screen.getByLabelText('Email'), 'sam@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'longenough1');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/'));
  });

  it('says the shop could not be reached when the network fails, without raw text', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    render(<LogInForm />);
    await userEvent.type(screen.getByLabelText('Email'), 'sam@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'longenough1');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/could not reach the shop/);
  });
});

describe('sign up form', () => {
  it('shows a short password and a bad email in words, each under its own field', async () => {
    vi.stubGlobal('fetch', reply(200, {}));
    render(<SignUpForm />);
    await userEvent.type(screen.getByLabelText('Name'), 'Sam');
    await userEvent.type(screen.getByLabelText('Email'), 'nope');
    await userEvent.type(screen.getByLabelText('Password'), 'short');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Enter an email address like name@example.com.')).toBeTruthy();
    expect(screen.getAllByText('Use 8 or more characters.').length).toBeGreaterThan(0);
    expect(screen.getByLabelText('Email').getAttribute('aria-invalid')).toBe('true');
  });

  it('puts a repeated email under the email field', async () => {
    vi.stubGlobal('fetch', reply(422, { code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL' }));
    render(<SignUpForm />);
    await userEvent.type(screen.getByLabelText('Name'), 'Sam');
    await userEvent.type(screen.getByLabelText('Email'), 'sam@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'longenough1');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('An account with this email already exists.')).toBeTruthy();
    expect(screen.getByLabelText('Email').getAttribute('aria-invalid')).toBe('true');
  });

  it('never sends a role, even if the page were changed to add one', async () => {
    const fetchMock = reply(200, { user: {} });
    vi.stubGlobal('fetch', fetchMock);
    render(<SignUpForm />);
    await userEvent.type(screen.getByLabelText('Name'), 'Sam');
    await userEvent.type(screen.getByLabelText('Email'), 'sam@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'longenough1');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const body = JSON.parse(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body));
    expect(body).toEqual({ name: 'Sam', email: 'sam@example.com', password: 'longenough1' });
  });

  it('shows and hides the password on request', async () => {
    render(<SignUpForm />);
    const field = screen.getByLabelText('Password') as HTMLInputElement;
    expect(field.type).toBe('password');
    await userEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(field.type).toBe('text');
    expect(screen.getByRole('button', { name: 'Hide password' })).toBeTruthy();
  });
});
