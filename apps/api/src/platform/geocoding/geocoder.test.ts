import { describe, expect, it, vi } from 'vitest';
import { testSettings } from '../../../test/test-settings';
import { withCache } from './geocoder.cache';
import { chooseGeocoder } from './geocoder.choice';
import { geocoderContract } from './geocoder.contract';
import { GeocoderUnavailableError, type Geocoder } from './geocoder.port';
import { createMemoryLogger } from '../logging/providers/memory/memory.logger';
import { createFakeGeocoder } from './providers/fake/fake.geocoder';
import { createNominatimGeocoder } from './providers/nominatim/nominatim.geocoder';
import { createSpacer } from './providers/nominatim/request-spacer';

const BENGALURU = {
  address: {
    road: 'Doctor B R Ambedkar Veedhi',
    city: 'Bengaluru',
    state: 'Karnataka',
    postcode: '560001',
    country_code: 'in',
  },
};

/** A stand-in for the real service: the same shapes it answered with on 2026-12-16, and no network. */
function serviceStub(
  answer: (lat: number) => unknown = (lat) =>
    lat > 10 ? BENGALURU : { error: 'Unable to geocode' },
) {
  return vi.fn(async (url: URL | string | Request) => {
    const lat = Number(new URL(String(url)).searchParams.get('lat'));
    return Response.json(answer(lat));
  });
}

const noWait = { wait: async () => undefined };
const nominatim = (stub = serviceStub(), extra = {}) =>
  createNominatimGeocoder({
    userAgent: 'PlayPeak/1.0 (+http://localhost:3000)',
    fetchImpl: stub as unknown as typeof fetch,
    spacer: noWait,
    ...extra,
  });

geocoderContract('fake', () => createFakeGeocoder(), {
  found: { point: { lat: 12.9797, lng: 77.5907 }, city: 'Bengaluru' },
  empty: { lat: 0, lng: 0 },
});
geocoderContract('nominatim (stubbed service)', () => nominatim(), {
  found: { point: { lat: 12.9797, lng: 77.5907 }, city: 'Bengaluru' },
  empty: { lat: 1, lng: 1 },
});

describe('Nominatim adapter', () => {
  it('names the application, asks for English and street level, and sends only numbers', async () => {
    const stub = serviceStub();
    await nominatim(stub).reverse({ lat: 12.9797, lng: 77.5907 });
    const [url, init] = stub.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.origin).toBe('https://nominatim.openstreetmap.org');
    expect(url.pathname).toBe('/reverse');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      format: 'jsonv2',
      lat: '12.9797',
      lon: '77.5907',
      zoom: '18',
      addressdetails: '1',
      'accept-language': 'en',
    });
    expect((init.headers as Record<string, string>)['User-Agent']).toBe(
      'PlayPeak/1.0 (+http://localhost:3000)',
    );
  });

  it('uses a town or a village when there is no city, and a district as the last resort', async () => {
    const answers = [
      { address: { town: 'Hosur', state: 'Tamil Nadu', country_code: 'in' } },
      { address: { village: 'Kumbalangi', state: 'Kerala', country_code: 'in' } },
      { address: { county: 'Mandya', state: 'Karnataka', country_code: 'in' } },
    ];
    const cities: (string | null | undefined)[] = [];
    for (const body of answers) {
      cities.push((await nominatim(serviceStub(() => body)).reverse({ lat: 12, lng: 77 }))?.city);
    }
    expect(cities).toEqual(['Hosur', 'Kumbalangi', 'Mandya']);
  });

  it('keeps a PIN code only when it is exactly one 6-digit code', async () => {
    const pins: (string | null | undefined)[] = [];
    for (const postcode of ['560 001', '560001;560002', 'SW1A 1AA', '056001', '', 560001]) {
      const body = { address: { city: 'X', state: 'Karnataka', postcode, country_code: 'in' } };
      pins.push((await nominatim(serviceStub(() => body)).reverse({ lat: 12, lng: 77 }))?.pin);
    }
    expect(pins).toEqual(['560001', null, null, null, null, null]);
  });

  it('says the service is unavailable when it is down, blocked, slow, or not making sense', async () => {
    const failures: [string, typeof fetch][] = [
      [
        'network',
        (async () => {
          throw new TypeError('fetch failed for https://x/?lat=12.97&lon=77.59');
        }) as typeof fetch,
      ],
      ['status 429', (async () => new Response('slow down', { status: 429 })) as typeof fetch],
      ['status 500', (async () => new Response('oops', { status: 500 })) as typeof fetch],
      ['not JSON', (async () => new Response('<html>', { status: 200 })) as typeof fetch],
      ['wrong shape', (async () => Response.json({ hello: 'world' })) as typeof fetch],
      ['an array', (async () => Response.json([1, 2])) as typeof fetch],
    ];
    for (const [label, fetchImpl] of failures) {
      const geocoder = createNominatimGeocoder({ userAgent: 'x', fetchImpl, spacer: noWait });
      const error = await geocoder.reverse({ lat: 12.97, lng: 77.59 }).catch((e: unknown) => e);
      expect(error, label).toBeInstanceOf(GeocoderUnavailableError);
      // The spot is personal data and must not travel inside an error.
      expect(String((error as Error).message), label).not.toMatch(/12\.97|77\.59/);
    }
  });

  it('gives up when the service takes too long', async () => {
    const hang = ((_url: unknown, init?: RequestInit) =>
      new Promise((_resolve, reject) =>
        init?.signal?.addEventListener('abort', () => reject(new Error('aborted'))),
      )) as unknown as typeof fetch;
    const geocoder = createNominatimGeocoder({
      userAgent: 'x',
      fetchImpl: hang,
      spacer: noWait,
      timeoutMs: 20,
    });
    await expect(geocoder.reverse({ lat: 12, lng: 77 })).rejects.toBeInstanceOf(
      GeocoderUnavailableError,
    );
  });
});

describe('request spacer', () => {
  it('lets the first call go at once and spaces the rest by the gap', async () => {
    let clock = 1000;
    const slept: number[] = [];
    const spacer = createSpacer({
      gapMs: 1000,
      maxWaiting: 5,
      now: () => clock,
      sleep: async (ms) => void slept.push(ms),
    });
    await spacer.wait();
    await spacer.wait();
    await spacer.wait();
    expect(slept).toEqual([1000, 2000]);
    clock += 10_000;
    await spacer.wait();
    expect(slept).toHaveLength(2);
  });

  it('turns callers away once too many are waiting', async () => {
    const release: (() => void)[] = [];
    const spacer = createSpacer({
      gapMs: 1000,
      maxWaiting: 2,
      now: () => 0,
      sleep: () => new Promise<void>((done) => release.push(done)),
    });
    await spacer.wait();
    const first = spacer.wait();
    const second = spacer.wait();
    await expect(spacer.wait()).rejects.toBeInstanceOf(GeocoderUnavailableError);
    release.forEach((done) => done());
    await Promise.all([first, second]);
    // Room has been made, so the next caller waits its turn instead of being turned away.
    const next = spacer.wait();
    release.at(-1)?.();
    await expect(next).resolves.toBeUndefined();
  });
});

describe('cache', () => {
  const counting = () => {
    const inner: Geocoder & { calls: number } = {
      calls: 0,
      async reverse() {
        inner.calls += 1;
        return { countryCode: 'in', city: 'Pune', state: 'Maharashtra', pin: '411001' };
      },
    };
    return inner;
  };

  it('answers the same spot twice with one question, until the time is up', async () => {
    let now = 0;
    const inner = counting();
    const cached = withCache(inner, { ttlMs: 1000, now: () => now });
    await cached.reverse({ lat: 18.52, lng: 73.85 });
    await cached.reverse({ lat: 18.52, lng: 73.85 });
    expect(inner.calls).toBe(1);
    now = 1001;
    await cached.reverse({ lat: 18.52, lng: 73.85 });
    expect(inner.calls).toBe(2);
  });

  it('forgets the oldest spot when full, and never remembers a failure', async () => {
    const inner = counting();
    const cached = withCache(inner, { maxSpots: 2 });
    for (const lat of [1, 2, 3]) await cached.reverse({ lat, lng: 1 });
    await cached.reverse({ lat: 1, lng: 1 });
    expect(inner.calls).toBe(4);
    const failing = withCache({
      reverse: async () => {
        throw new GeocoderUnavailableError('down');
      },
    });
    await expect(failing.reverse({ lat: 1, lng: 1 })).rejects.toBeInstanceOf(
      GeocoderUnavailableError,
    );
  });
});

describe('choice by setting', () => {
  const logger = createMemoryLogger();

  it('refuses the fake in production, because it invents addresses', () => {
    const settings = testSettings({ GEOCODING_PROVIDERS: 'fake', NODE_ENV: 'production' });
    expect(() => chooseGeocoder(settings, logger)).toThrow(/may not include fake in production/);
  });

  it('gives the fake outside production and the real service otherwise', () => {
    expect(chooseGeocoder(testSettings({ GEOCODING_PROVIDERS: 'fake' }), logger)).toHaveProperty(
      'asked',
    );
    const real = testSettings({ GEOCODING_PROVIDERS: 'nominatim' });
    expect(chooseGeocoder(real, logger)).not.toHaveProperty('asked');
  });
});
