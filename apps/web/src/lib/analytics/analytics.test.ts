// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Analytics } from './analytics.port';
import {
  hasAnalytics,
  pageViewed,
  startAnalytics,
  stopAnalytics,
  track,
} from './analytics-runtime';
import { cleanPath, isAdminPath, mayRecord } from './clean-path';
import { enabledAnalytics } from './registry';
import { eventsFor } from './route-events';

function fakeTool(id: string): Analytics & { calls: string[] } {
  const calls: string[] = [];
  return {
    id,
    calls,
    load: () => void calls.push('load'),
    pageView: (path) => void calls.push(`page ${path}`),
    recording: (on) => void calls.push(`recording ${on}`),
    track: (event) => void calls.push(`event ${event.name}`),
    forget: () => void calls.push('forget'),
  };
}

afterEach(() => stopAnalytics());

describe('cleanPath', () => {
  it('removes the age and the search words, and keeps the other filters', () => {
    expect(cleanPath('/products?age=6&players=3&q=lego&page=2')).toBe('/products?players=3&page=2');
    expect(cleanPath('/products?age=6')).toBe('/products');
  });

  it('replaces record ids so an order or payment id never leaves the site', () => {
    const id = '65ab1234cd5678ef90ab1234';
    expect(cleanPath(`/orders/${id}`)).toBe('/orders/:id');
    expect(cleanPath(`/checkout/confirmation/${id}`)).toBe('/checkout/confirmation/:id');
    expect(cleanPath('/products/river-race')).toBe('/products/river-race');
  });
});

describe('where tools may run', () => {
  it('lets Clarity record only the public pages', () => {
    for (const ok of [
      '/',
      '/products',
      '/products/river-race',
      '/category/puzzles',
      '/cart',
      '/about',
      '/privacy',
    ]) {
      expect(mayRecord(ok), ok).toBe(true);
    }
    for (const no of [
      '/log-in',
      '/sign-up',
      '/checkout',
      '/checkout/processing/abc',
      '/account',
      '/orders',
      '/orders/1',
      '/addresses',
      '/admin/products',
    ]) {
      expect(mayRecord(no), no).toBe(false);
    }
  });

  it('keeps every tool off the admin pages', () => {
    expect(isAdminPath('/admin')).toBe(true);
    expect(isAdminPath('/admin/orders/1')).toBe(true);
    expect(isAdminPath('/administration')).toBe(false);
  });
});

describe('registry', () => {
  it('turns on only the tools that are listed and have their id', () => {
    const settings = { ga4MeasurementId: 'G-TEST', clarityProjectId: '' };
    expect(enabledAnalytics('ga4,clarity', settings).map((t) => t.id)).toEqual(['ga4']);
    expect(enabledAnalytics('', settings)).toEqual([]);
    expect(enabledAnalytics('nope, GA4 ', settings).map((t) => t.id)).toEqual(['ga4']);
  });
});

describe('runtime', () => {
  beforeEach(() => window.history.replaceState({}, '', '/products'));

  it('does nothing until tools are started, and track is safe to call', () => {
    expect(hasAnalytics()).toBe(false);
    expect(() => track({ name: 'search' })).not.toThrow();
  });

  it('loads the tools when started and forgets them when stopped', () => {
    const tool = fakeTool('ga4');
    startAnalytics([tool]);
    expect(tool.calls).toEqual(['load']);
    track({ name: 'add_to_cart', product: 'river-race', quantity: 2 });
    stopAnalytics();
    track({ name: 'search' });
    expect(tool.calls).toEqual(['load', 'event add_to_cart', 'forget']);
  });

  it('switches recording on only where allowed and sends nothing from admin pages', () => {
    const tool = fakeTool('clarity');
    startAnalytics([tool]);
    pageViewed('/products', '/products');
    pageViewed('/checkout', '/checkout');
    pageViewed('/admin/orders', '/admin/orders');
    expect(tool.calls).toEqual([
      'load',
      'recording true',
      'page /products',
      'recording false',
      'page /checkout',
      'recording false',
    ]);
    vi.spyOn(window, 'location', 'get').mockReturnValue({ pathname: '/admin/orders' } as Location);
    track({ name: 'search' });
    expect(tool.calls.at(-1)).toBe('recording false');
    vi.restoreAllMocks();
  });
});

describe('route events', () => {
  const events = (path: string, query = '') => eventsFor(path, new URLSearchParams(query));

  it('sends a search without its words, and the age as a stage name', () => {
    expect(events('/products', 'q=lego&age=8&playersMin=3&playersMax=4')).toEqual([
      { name: 'search' },
      { name: 'filter', stage: 'Ridge', players: '3-4' },
    ]);
    expect(JSON.stringify(events('/products', 'q=lego'))).not.toContain('lego');
  });

  it('knows a product view, the start of checkout and a placed order, and nothing else', () => {
    expect(events('/products/river-race')).toEqual([
      { name: 'product_view', product: 'river-race' },
    ]);
    expect(events('/checkout')).toEqual([{ name: 'checkout_start' }]);
    expect(events('/checkout/confirmation/65ab')).toEqual([{ name: 'order_placed' }]);
    expect(events('/orders/65ab')).toEqual([]);
    expect(events('/products', '')).toEqual([]);
  });
});
