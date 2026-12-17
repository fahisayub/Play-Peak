import { describe, expect, it } from 'vitest';
import { createFakeGeocoder } from '../../platform/geocoding/providers/fake/fake.geocoder';
import { locateAddress } from './address-location';

const BENGALURU = { lat: 12.9797, lng: 77.5907 };

describe('locateAddress', () => {
  it('fills city, state and PIN from what the service knows', async () => {
    expect(await locateAddress(createFakeGeocoder(), BENGALURU)).toEqual({
      city: 'Bengaluru',
      state: 'Karnataka',
      pin: '560001',
    });
  });

  it("matches the service's spelling of a state to our list", async () => {
    const found = await locateAddress(createFakeGeocoder(), { lat: 28.6129, lng: 77.2295 });
    expect(found).toEqual({ city: 'New Delhi', state: 'Delhi', pin: '110003' });
  });

  it('leaves out, as null, what the service could not say', async () => {
    const found = await locateAddress(createFakeGeocoder(), { lat: 9.9312, lng: 76.2673 });
    expect(found).toEqual({ city: 'Kochi', state: 'Kerala', pin: null });
  });

  it('does not ask the service at all about a spot outside India', async () => {
    const geocoder = createFakeGeocoder();
    await expect(locateAddress(geocoder, { lat: 51.5, lng: -0.12 })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
    expect(geocoder.asked).toEqual([]);
  });

  it('refuses a place the service puts in another country, even inside our rough box', async () => {
    const geocoder = createFakeGeocoder();
    await expect(locateAddress(geocoder, { lat: 27.7, lng: 85.3 })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      message: expect.stringContaining('India'),
    });
    expect(geocoder.asked).toHaveLength(1);
  });

  it('says there is nothing there when the service has no address', async () => {
    await expect(locateAddress(createFakeGeocoder(), { lat: 20, lng: 70 })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('says the lookup is unavailable, calmly, when the service cannot answer', async () => {
    const geocoder = createFakeGeocoder();
    geocoder.breakNext();
    const error = await locateAddress(geocoder, BENGALURU).catch((e: unknown) => e);
    expect(error).toMatchObject({ code: 'LOOKUP_UNAVAILABLE' });
    expect(String((error as Error).message)).not.toMatch(/12\.97|77\.59|fake/i);
    // The next try works: one failure is not remembered.
    expect((await locateAddress(geocoder, BENGALURU)).city).toBe('Bengaluru');
  });

  it('lets a real fault through as a fault, not as a polite message', async () => {
    const broken = { reverse: async () => Promise.reject(new TypeError('bug')) };
    await expect(locateAddress(broken, BENGALURU)).rejects.toThrow('bug');
  });
});
