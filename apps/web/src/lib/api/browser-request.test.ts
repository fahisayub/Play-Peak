import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiRequest, NETWORK_MESSAGE } from './browser-request';

const answer = (status: number, body: unknown) =>
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })));

afterEach(() => vi.unstubAllGlobals());

describe('apiRequest', () => {
  it('returns the data of a good answer', async () => {
    answer(200, { data: { count: 3 } });
    expect(await apiRequest('GET', '/api/v1/cart/count')).toEqual({ ok: true, data: { count: 3 } });
  });

  it('sends a body as JSON with the session cookie', async () => {
    answer(200, { data: {} });
    await apiRequest('PUT', '/x', { quantity: 2 });
    const [, init] = vi.mocked(fetch).mock.calls[0]!;
    expect(init).toMatchObject({
      method: 'PUT',
      credentials: 'same-origin',
      body: '{"quantity":2}',
    });
  });

  it('returns the code, message and field errors of a refusal', async () => {
    answer(422, {
      error: { code: 'VALIDATION_ERROR', message: 'Check the form.', fields: { pin: 'Bad' } },
    });
    expect(await apiRequest('POST', '/x', {})).toEqual({
      ok: false,
      status: 422,
      code: 'VALIDATION_ERROR',
      message: 'Check the form.',
      fields: { pin: 'Bad' },
    });
  });

  it('gives a plain message when the answer is not the API shape', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>', { status: 502 })));
    const result = await apiRequest('GET', '/x');
    expect(result).toMatchObject({ ok: false, status: 502, code: 'INTERNAL' });
  });

  it('never throws when the connection is lost', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    expect(await apiRequest('GET', '/x')).toEqual({
      ok: false,
      status: 0,
      code: 'NETWORK',
      message: NETWORK_MESSAGE,
    });
  });
});
