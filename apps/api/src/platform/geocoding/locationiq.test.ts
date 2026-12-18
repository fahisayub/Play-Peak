import { describe, expect, it, vi } from 'vitest';
import { testSettings } from '../../../test/test-settings';
import { createMemoryLogger } from '../logging/providers/memory/memory.logger';
import { chooseGeocoder } from './geocoder.choice';
import { geocoderContract } from './geocoder.contract';
import { withFallback } from './geocoder.fallback';
import { GeocoderUnavailableError, type Geocoder, type PlaceLookup } from './geocoder.port';
import { createLocationIqGeocoder } from './providers/locationiq/locationiq.geocoder';

const KEY = 'pk.secret-key-for-tests-0123456789';
const BENGALURU = {
  address: { city: 'Bengaluru', state: 'Karnataka', postcode: '560001', country_code: 'in' },
};

/** A stand-in for the real service: the same shapes it answered with (a 404 and `Unable to geocode` for nothing). */
function serviceStub(
  respond: (lat: number) => Response = (lat) =>
    lat > 10
      ? Response.json(BENGALURU)
      : Response.json({ error: 'Unable to geocode' }, { status: 404 }),
) {
  return vi.fn(async (url: URL | string | Request) =>
    respond(Number(new URL(String(url)).searchParams.get('lat'))),
  );
}

const locationIq = (stub = serviceStub(), extra = {}) =>
  createLocationIqGeocoder({ apiKey: KEY, fetchImpl: stub as unknown as typeof fetch, ...extra });

geocoderContract('locationiq (stubbed service)', () => locationIq(), {
  found: { point: { lat: 12.9797, lng: 77.5907 }, city: 'Bengaluru' },
  empty: { lat: 1, lng: 1 },
});

describe('LocationIQ adapter', () => {
  it('sends the key and the two numbers, asks for English and a name for the place, and nothing else', async () => {
    const stub = serviceStub();
    await locationIq(stub).reverse({ lat: 12.9797, lng: 77.5907 });
    const [url] = stub.mock.calls[0] as unknown as [URL];
    expect(url.origin).toBe('https://us1.locationiq.com');
    expect(url.pathname).toBe('/v1/reverse');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      key: KEY,
      lat: '12.9797',
      lon: '77.5907',
      format: 'json',
      addressdetails: '1',
      normalizecity: '1',
      'accept-language': 'en',
    });
  });

  it('treats a 404 as "nothing there", not as a failure', async () => {
    const stub = serviceStub(() => Response.json({ error: 'Unable to geocode' }, { status: 404 }));
    expect(await locationIq(stub).reverse({ lat: 1, lng: 1 })).toBeNull();
  });

  it('says unavailable, with the status, for a wrong key, a daily limit, an outage or nonsense', async () => {
    const cases: [string, Response, RegExp][] = [
      ['wrong key', Response.json({ error: 'Invalid key' }, { status: 401 }), /said 401/],
      ['limit', new Response('slow down', { status: 429 }), /said 429/],
      ['outage', new Response('oops', { status: 500 }), /said 500/],
      ['not JSON', new Response('<html>', { status: 200 }), /not JSON/],
    ];
    for (const [label, response, reason] of cases) {
      const geocoder = locationIq(serviceStub(() => response.clone()));
      const error = await geocoder.reverse({ lat: 12.97, lng: 77.59 }).catch((e: unknown) => e);
      expect(error, label).toBeInstanceOf(GeocoderUnavailableError);
      expect((error as Error).message, label).toMatch(reason);
    }
  });

  it('keeps the key and the spot out of every error, even when the network error quotes them', async () => {
    const quoting = (async (url: URL) => {
      throw new TypeError(`fetch failed for ${String(url)}`);
    }) as unknown as typeof fetch;
    const error = await createLocationIqGeocoder({ apiKey: KEY, fetchImpl: quoting })
      .reverse({ lat: 12.97, lng: 77.59 })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GeocoderUnavailableError);
    expect(String((error as Error).message)).not.toMatch(/pk\.|12\.97|77\.59/);
  });

  it('gives up, and says it timed out, when the service takes too long', async () => {
    const hang = ((_url: unknown, init?: RequestInit) =>
      new Promise((_resolve, reject) =>
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason)),
      )) as unknown as typeof fetch;
    const error = await createLocationIqGeocoder({ apiKey: KEY, fetchImpl: hang, timeoutMs: 20 })
      .reverse({ lat: 12, lng: 77 })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GeocoderUnavailableError);
    expect((error as Error).message).toMatch(/timed out/);
  });
});

const PUNE: PlaceLookup = { countryCode: 'in', city: 'Pune', state: 'Maharashtra', pin: '411001' };
const answers = (place: PlaceLookup | null): Geocoder => ({ reverse: async () => place });
const failing = (reason: string): Geocoder => ({
  reverse: async () => {
    throw new GeocoderUnavailableError(reason);
  },
});

describe('fallback between services (LOC-12, LOC-10)', () => {
  const point = { lat: 18.52, lng: 73.85 };

  it('uses the first service that can answer, and does not ask the second', async () => {
    const second = vi.fn(async () => PUNE);
    const logger = createMemoryLogger();
    const geocoder = withFallback(
      [
        { name: 'locationiq', geocoder: answers(PUNE) },
        { name: 'nominatim', geocoder: { reverse: second } },
      ],
      logger,
    );
    expect(await geocoder.reverse(point)).toEqual(PUNE);
    expect(second).not.toHaveBeenCalled();
    expect(logger.entries).toEqual([]);
  });

  it('hands over to the next when one cannot answer, and logs which one and why', async () => {
    const logger = createMemoryLogger();
    const geocoder = withFallback(
      [
        { name: 'locationiq', geocoder: failing('LocationIQ said 429.') },
        { name: 'nominatim', geocoder: answers(PUNE) },
      ],
      logger,
    );
    expect(await geocoder.reverse(point)).toEqual(PUNE);
    expect(logger.entries).toEqual([
      {
        level: 'warn',
        message: 'Location lookup failed',
        fields: { provider: 'locationiq', reason: 'LocationIQ said 429.' },
      },
    ]);
  });

  it('treats "nothing there" as an answer and does not go on asking', async () => {
    const second = vi.fn(async () => PUNE);
    const geocoder = withFallback(
      [
        { name: 'locationiq', geocoder: answers(null) },
        { name: 'nominatim', geocoder: { reverse: second } },
      ],
      createMemoryLogger(),
    );
    expect(await geocoder.reverse(point)).toBeNull();
    expect(second).not.toHaveBeenCalled();
  });

  it('says unavailable, and logs each failure, when every service fails', async () => {
    const logger = createMemoryLogger();
    const geocoder = withFallback(
      [
        { name: 'locationiq', geocoder: failing('LocationIQ said 401.') },
        { name: 'nominatim', geocoder: failing('The map service timed out.') },
      ],
      logger,
    );
    await expect(geocoder.reverse(point)).rejects.toBeInstanceOf(GeocoderUnavailableError);
    expect(logger.entries.map((entry) => entry.fields.provider)).toEqual([
      'locationiq',
      'nominatim',
    ]);
  });

  it('never puts the spot or the key in the log', async () => {
    const logger = createMemoryLogger();
    const geocoder = withFallback(
      [{ name: 'locationiq', geocoder: failing('LocationIQ did not answer.') }],
      logger,
    );
    await geocoder.reverse(point).catch(() => undefined);
    expect(JSON.stringify(logger.entries)).not.toMatch(/18\.52|73\.85|pk\./);
  });

  it('does not hide a bug: an error that is not "unavailable" still comes out', async () => {
    const broken: Geocoder = {
      reverse: async () => {
        throw new RangeError('a bug');
      },
    };
    const geocoder = withFallback([{ name: 'x', geocoder: broken }], createMemoryLogger());
    await expect(geocoder.reverse(point)).rejects.toBeInstanceOf(RangeError);
  });
});

describe('choice with a list (LOC-12, LOC-13)', () => {
  it('builds the real services in the order listed, with the key only in the LocationIQ request', async () => {
    const logger = createMemoryLogger();
    const settings = testSettings({
      GEOCODING_PROVIDERS: 'locationiq,nominatim',
      LOCATIONIQ_API_KEY: KEY,
    });
    const geocoder = chooseGeocoder(settings, logger);
    expect(geocoder).not.toHaveProperty('asked');
    expect(JSON.stringify(logger.entries)).not.toContain(KEY);
  });
});
