/** Every screen of the shop, and the sizes the responsive standard is checked at (docs/DESIGN.md section 4, spec 006). */

export type Who = 'public' | 'shopper' | 'admin';

/** Real ids for the screens that need one, made once by `prepareShop` in responsive-data.ts. */
export interface Ids {
  slug: string;
  productId: string;
  orderId: string;
  paymentId: string;
}

/** `pattern` is the folder under apps/web/src/app; `extra` marks a state of a screen that has no folder of its own. */
export interface Route {
  pattern: string;
  who: Who;
  path: (ids: Ids) => string;
  extra?: true;
}

const fixed = (path: string) => () => path;

export const ROUTES: Route[] = [
  { pattern: '/', who: 'public', path: fixed('/') },
  { pattern: '/products', who: 'public', path: fixed('/products') },
  {
    pattern: '/products',
    who: 'public',
    path: fixed('/products?age=8&playersMin=2&playersMax=4'),
    extra: true,
  },
  { pattern: '/products', who: 'public', path: fixed('/products?q=zzzzqqq'), extra: true },
  { pattern: '/category/[slug]', who: 'public', path: fixed('/category/board-games') },
  { pattern: '/products/[slug]', who: 'public', path: (ids) => `/products/${ids.slug}` },
  { pattern: '/about', who: 'public', path: fixed('/about') },
  { pattern: '/contact', who: 'public', path: fixed('/contact') },
  { pattern: '/privacy', who: 'public', path: fixed('/privacy') },
  { pattern: '/terms', who: 'public', path: fixed('/terms') },
  { pattern: '/shipping-returns', who: 'public', path: fixed('/shipping-returns') },
  { pattern: '/sign-up', who: 'public', path: fixed('/sign-up') },
  { pattern: '/log-in', who: 'public', path: fixed('/log-in') },
  { pattern: '/no-such-page', who: 'public', path: fixed('/no-such-page'), extra: true },
  { pattern: '/cart', who: 'shopper', path: fixed('/cart') },
  { pattern: '/checkout', who: 'shopper', path: fixed('/checkout') },
  {
    pattern: '/checkout/processing/[paymentId]',
    who: 'shopper',
    path: (ids) => `/checkout/processing/${ids.paymentId}`,
  },
  {
    pattern: '/checkout/confirmation/[orderId]',
    who: 'shopper',
    path: (ids) => `/checkout/confirmation/${ids.orderId}`,
  },
  { pattern: '/orders', who: 'shopper', path: fixed('/orders') },
  { pattern: '/orders/[id]', who: 'shopper', path: (ids) => `/orders/${ids.orderId}` },
  { pattern: '/addresses', who: 'shopper', path: fixed('/addresses') },
  { pattern: '/account', who: 'shopper', path: fixed('/account') },
  { pattern: '/admin', who: 'admin', path: fixed('/admin') },
  { pattern: '/admin/products', who: 'admin', path: fixed('/admin/products') },
  { pattern: '/admin/products/new', who: 'admin', path: fixed('/admin/products/new') },
  {
    pattern: '/admin/products/[id]',
    who: 'admin',
    path: (ids) => `/admin/products/${ids.productId}`,
  },
  { pattern: '/admin/categories', who: 'admin', path: fixed('/admin/categories') },
  { pattern: '/admin/orders', who: 'admin', path: fixed('/admin/orders') },
  { pattern: '/admin/orders/[id]', who: 'admin', path: (ids) => `/admin/orders/${ids.orderId}` },
  { pattern: '/admin/payments', who: 'admin', path: fixed('/admin/payments') },
  {
    pattern: '/admin/payments/[id]',
    who: 'admin',
    path: (ids) => `/admin/payments/${ids.paymentId}`,
  },
  { pattern: '/admin/customers', who: 'admin', path: fixed('/admin/customers') },
  { pattern: '/admin/reviews', who: 'admin', path: fixed('/admin/reviews') },
  { pattern: '/admin/team', who: 'admin', path: fixed('/admin/team') },
];

/** A window size; `shot` marks the sizes whose screenshots are saved for reading by eye. */
export interface Size {
  name: string;
  width: number;
  height: number;
  shot?: boolean;
  /** The browser's own text size, as a percentage of 16px (a person who chose larger text). */
  text?: number;
}

const size = (width: number, height: number, shot = false): Size => ({
  name: `${width}x${height}`,
  width,
  height,
  shot,
});

/** Run on every `bun run e2e`. */
export const QUICK: Size[] = [
  size(320, 800),
  size(320, 256),
  size(390, 844),
  size(768, 1024),
  size(844, 390),
  size(1440, 900),
  size(1920, 1080),
];

/** Run by `bun run e2e:responsive`: phones, tablets, laptops, large monitors. */
const DEVICES: Size[] = [
  size(320, 568, true),
  size(360, 780),
  size(375, 667),
  size(390, 844, true),
  size(412, 839),
  size(428, 926),
  size(568, 320),
  size(768, 1024, true),
  size(1024, 768, true),
  size(1280, 800),
  size(1440, 900, true),
  size(2560, 1440, true),
];

/** A 1280 x 800 window zoomed to 133%, 150%, 175%, 200%, 300% and 400% (Playwright has no zoom, so the equivalent window). */
const ZOOMED: Size[] = [
  size(960, 600),
  size(853, 533),
  size(731, 457),
  size(640, 400),
  size(427, 267),
];

/** One pixel each side of the three breakpoints. */
const EDGES: Size[] = [767, 768, 1023, 1024, 1279, 1280].map((width) => size(width, 800));

/** A browser set to larger text (125% of 16px is 20px): nothing may overlap or be cut off. */
const LARGER_TEXT: Size[] = [size(390, 844), size(768, 1024), size(1440, 900)].map((s) => ({
  ...s,
  name: `${s.name} text 125%`,
  text: 125,
}));

/** Every size once, whichever list it appears in. */
const once = (sizes: Size[]): Size[] => [...new Map(sizes.map((s) => [s.name, s])).values()];

export const FULL: Size[] = once([...QUICK, ...DEVICES, ...ZOOMED, ...EDGES, ...LARGER_TEXT]);
