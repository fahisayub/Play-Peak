import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  createAddressBody,
  createOrderBody,
  createProductBody,
  productsQuery,
  putCartItemBody,
  putReviewBody,
  signInBody,
  signUpBody,
  updateProductBody,
  uploadUrlBody,
} from './index';

const validProduct = {
  name: ' River Race ',
  brand: 'Maker',
  sku: 'BG-001',
  description: 'Race down the river.',
  categoryId: 'a'.repeat(24),
  boxAge: 6,
  minPlayers: 2,
  maxPlayers: 4,
  playTimeMin: 20,
  playTimeMax: 30,
  priceMinor: 69900,
  stock: 5,
  hasSmallParts: true,
  images: [{ key: 'products/river.jpg', alt: 'River Race, box' }],
};

function fieldErrors(result: {
  success: boolean;
  error?: { issues: { path: PropertyKey[]; message: string }[] };
}) {
  return Object.fromEntries(
    (result.error?.issues ?? []).map((i) => [String(i.path[0]), i.message]),
  );
}

describe('sign up and sign in', () => {
  it('drops a role sent by the browser and cleans the email', () => {
    const parsed = signUpBody.parse({
      name: ' Sam ',
      email: ' Sam@Example.COM ',
      password: 'longenough',
      role: 'admin',
    });
    expect(parsed).toEqual({ name: 'Sam', email: 'sam@example.com', password: 'longenough' });
  });

  it('asks for 8 or more characters', () => {
    const result = signUpBody.safeParse({
      name: 'Sam',
      email: 'sam@example.com',
      password: 'short',
    });
    expect(fieldErrors(result).password).toBe('Use 8 or more characters.');
  });

  it('gives a plain message for a bad email', () => {
    const result = signInBody.safeParse({ email: 'nope', password: 'x' });
    expect(fieldErrors(result).email).toBe('Enter an email address like name@example.com.');
  });
});

describe('addresses', () => {
  const base = {
    name: 'Sam',
    phone: '98765 43210',
    line: '12 Lake Road',
    city: 'Kochi',
    state: 'Kerala',
    pin: '682024',
  };

  it('stores the phone with the country code and defaults the country', () => {
    const parsed = createAddressBody.parse(base);
    expect(parsed.phone).toBe('+919876543210');
    expect(parsed.country).toBe('IN');
  });

  it('refuses a bad PIN, phone and state with plain messages', () => {
    const result = createAddressBody.safeParse({
      ...base,
      pin: '1234',
      phone: '12345',
      state: 'Atlantis',
    });
    const errors = fieldErrors(result);
    expect(errors.pin).toBe('Enter a 6-digit PIN.');
    expect(errors.phone).toBe('Enter a 10-digit phone number.');
    expect(errors.state).toBe('Choose a state.');
  });
});

describe('products', () => {
  it('accepts a good product and trims the name', () => {
    expect(createProductBody.parse(validProduct).name).toBe('River Race');
  });

  it('refuses a range where the most is below the fewest', () => {
    const result = createProductBody.safeParse({
      ...validProduct,
      minPlayers: 5,
      maxPlayers: 2,
      playTimeMin: 40,
    });
    const errors = fieldErrors(result);
    expect(errors.maxPlayers).toBe("The most can't be fewer than the fewest.");
    expect(errors.playTimeMax).toBe("The longest can't be shorter than the shortest.");
  });

  it('keeps pictures between 1 and 6, a price above 0 and stock of 0 or more', () => {
    expect(fieldErrors(createProductBody.safeParse({ ...validProduct, images: [] })).images).toBe(
      'Add at least one picture.',
    );
    const seven = Array.from({ length: 7 }, (_, i) => ({ key: `k${i}`, alt: 'a' }));
    expect(createProductBody.safeParse({ ...validProduct, images: seven }).success).toBe(false);
    expect(createProductBody.safeParse({ ...validProduct, priceMinor: 0 }).success).toBe(false);
    expect(createProductBody.safeParse({ ...validProduct, stock: -1 }).success).toBe(false);
    expect(createProductBody.safeParse({ ...validProduct, stock: 0 }).success).toBe(true);
  });

  it('refuses a barcode with a wrong check digit and a box age out of range', () => {
    expect(createProductBody.safeParse({ ...validProduct, gtin: '4006381333932' }).success).toBe(
      false,
    );
    expect(createProductBody.safeParse({ ...validProduct, gtin: '4006381333931' }).success).toBe(
      true,
    );
    expect(createProductBody.safeParse({ ...validProduct, boxAge: 13 }).success).toBe(false);
  });

  it('needs the version on an update and does not require the other fields', () => {
    expect(updateProductBody.safeParse({ stock: 3 }).success).toBe(false);
    expect(updateProductBody.parse({ version: 2 })).toEqual({ version: 2 });
  });

  it('needs the stock that was read whenever it carries a stock (STK-1)', () => {
    expect(updateProductBody.safeParse({ stock: 3, version: 2 }).success).toBe(false);
    expect(updateProductBody.parse({ stock: 3, stockWas: 7, version: 2 })).toEqual({
      stock: 3,
      stockWas: 7,
      version: 2,
    });
  });

  it('never lets the browser set minAge', () => {
    expect('minAge' in createProductBody.parse({ ...validProduct, minAge: 3 })).toBe(false);
  });
});

describe('product list query', () => {
  it('reads strings from the address and applies defaults', () => {
    const parsed = productsQuery.parse({
      age: '5',
      playersMin: '3',
      playersMax: '4',
      page: '2',
      q: ' dino ',
    });
    expect(parsed).toMatchObject({
      age: 5,
      playersMin: 3,
      playersMax: 4,
      page: 2,
      pageSize: 12,
      q: 'dino',
    });
  });

  it('treats blanks as not given and refuses an age that is not a stage', () => {
    expect(productsQuery.parse({ age: '', playersMin: '' }).age).toBeUndefined();
    expect(productsQuery.safeParse({ age: '7' }).success).toBe(false);
  });

  it('caps the page size at 48', () => {
    expect(productsQuery.safeParse({ pageSize: '49' }).success).toBe(false);
    expect(productsQuery.parse({ pageSize: '48' }).pageSize).toBe(48);
  });
});

describe('cart, orders and reviews', () => {
  it('keeps a quantity between 1 and 10', () => {
    expect(putCartItemBody.safeParse({ quantity: 0 }).success).toBe(false);
    expect(putCartItemBody.safeParse({ quantity: 11 }).success).toBe(false);
    expect(putCartItemBody.safeParse({ quantity: 10 }).success).toBe(true);
  });

  it('never reads a price from an order request', () => {
    const body = {
      addressId: 'b'.repeat(24),
      expectedTotalMinor: 161_820,
      idempotencyKey: randomUUID(),
      payment: { provider: 'fake' },
      totalMinor: 1,
    };
    // Only the total the shopper saw is read, to be checked; a price field is dropped.
    const parsed = createOrderBody.parse(body);
    expect('totalMinor' in parsed).toBe(false);
    expect(parsed.expectedTotalMinor).toBe(161_820);
    const { expectedTotalMinor: _seen, ...noTotal } = body;
    expect(createOrderBody.safeParse(noTotal).success).toBe(false);
    expect(createOrderBody.safeParse({ ...body, expectedTotalMinor: 0 }).success).toBe(false);
    expect(createOrderBody.safeParse({ ...body, expectedTotalMinor: 10.5 }).success).toBe(false);
    expect(createOrderBody.safeParse({ ...body, idempotencyKey: 'not-a-uuid' }).success).toBe(
      false,
    );
  });

  it('wants a rating from 1 to 5 and treats empty text as not given', () => {
    expect(putReviewBody.safeParse({ rating: 6 }).success).toBe(false);
    expect(putReviewBody.parse({ rating: 4, title: '  ', body: '' })).toEqual({ rating: 4 });
  });

  it('accepts only small JPG, PNG and WebP uploads', () => {
    expect(uploadUrlBody.safeParse({ contentType: 'image/png', size: 1000 }).success).toBe(true);
    expect(uploadUrlBody.safeParse({ contentType: 'image/gif', size: 1000 }).success).toBe(false);
    expect(
      uploadUrlBody.safeParse({ contentType: 'image/png', size: 3 * 1024 * 1024 }).success,
    ).toBe(false);
  });
});
