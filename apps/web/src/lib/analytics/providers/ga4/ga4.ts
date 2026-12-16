import type { Analytics, AnalyticsEvent } from '../../analytics.port';

type Gtag = (...args: unknown[]) => void;
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

/** Google Analytics 4. Loaded only after Accept; no page view is sent automatically, so the address can be cleaned first. */
export function createGa4(measurementId: string): Analytics {
  const send: Gtag = (...args) => window.gtag?.(...args);
  return {
    id: 'ga4',
    load() {
      if (document.getElementById('ga4-script')) return;
      window.dataLayer = window.dataLayer ?? [];
      window.gtag = function gtag() {
        // gtag reads the `arguments` object itself, so it must be pushed as is.
        // eslint-disable-next-line prefer-rest-params
        window.dataLayer?.push(arguments);
      };
      send('js', new Date());
      send('config', measurementId, { send_page_view: false, allow_google_signals: false });
      const script = document.createElement('script');
      script.id = 'ga4-script';
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
      document.head.append(script);
    },
    pageView(path) {
      send('event', 'page_view', { page_path: path, page_location: `${location.origin}${path}` });
    },
    track({ name, ...details }: AnalyticsEvent) {
      send('event', name, details);
    },
    forget() {
      for (const cookie of document.cookie.split('; ')) {
        const key = cookie.split('=')[0] ?? '';
        if (key === '_ga' || key.startsWith('_ga_') || key === '_gid') {
          document.cookie = `${key}=; Max-Age=0; path=/`;
        }
      }
    },
  };
}
