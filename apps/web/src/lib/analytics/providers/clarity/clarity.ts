import type { Analytics } from '../../analytics.port';

type ClarityCall = (...args: unknown[]) => void;
declare global {
  interface Window {
    clarity?: ClarityCall & { q?: unknown[][] };
  }
}

/**
 * Microsoft Clarity: recordings and heatmaps, with strict masking. It records only the pages `mayRecord` allows,
 * which the provider component checks; the events it sends are the same plain ones as Google's.
 */
export function createClarity(projectId: string): Analytics {
  const call: ClarityCall = (...args) => window.clarity?.(...args);
  let recordingNow = true;
  return {
    id: 'clarity',
    load() {
      if (document.getElementById('clarity-script')) return;
      const queue: ClarityCall & { q?: unknown[][] } = function clarity() {
        // Calls made before the script arrives are queued the way Clarity's own snippet does it.
        // eslint-disable-next-line prefer-rest-params
        (queue.q = queue.q ?? []).push(Array.from(arguments));
      };
      window.clarity = window.clarity ?? queue;
      call('consent');
      const script = document.createElement('script');
      script.id = 'clarity-script';
      script.async = true;
      script.src = `https://www.clarity.ms/tag/${encodeURIComponent(projectId)}`;
      document.head.append(script);
    },
    pageView() {
      // Clarity follows page changes by itself.
    },
    recording(on) {
      if (on === recordingNow) return;
      recordingNow = on;
      call(on ? 'start' : 'stop');
    },
    track({ name }) {
      call('event', name);
    },
    forget() {
      call('consent', false);
      for (const cookie of document.cookie.split('; ')) {
        const key = cookie.split('=')[0] ?? '';
        if (key.startsWith('_clck') || key.startsWith('_clsk') || key === 'CLID') {
          document.cookie = `${key}=; Max-Age=0; path=/`;
        }
      }
    },
  };
}
