import { useSyncExternalStore } from 'react';

export type LocationFailure = 'unsupported' | 'denied' | 'unavailable' | 'timeout';

export type PositionResult =
  { ok: true; lat: number; lng: number } | { ok: false; reason: LocationFailure };

/** A phone may need a few seconds for a GPS fix, so this is longer than a page would normally wait. */
const WAIT_MS = 15_000;
/** A position found in the last minute is good enough: the lookup only needs the street. */
const REUSE_MS = 60_000;

/** `GeolocationPositionError.code` values (MDN): 1 denied, 3 timed out, anything else could not be found. */
const failureFor = (code: number): LocationFailure =>
  code === 1 ? 'denied' : code === 3 ? 'timeout' : 'unavailable';

const supportedNow = (): boolean =>
  typeof navigator !== 'undefined' && 'geolocation' in navigator && window.isSecureContext;

/** True once the page is in a browser that can give a location. False while rendering on the server. */
export function useCanLocate(): boolean {
  return useSyncExternalStore(
    () => () => undefined,
    supportedNow,
    () => false,
  );
}

/**
 * Asks the browser where the device is. The browser asks the person; nothing is read until they agree. It never
 * rejects: every outcome is a result, so the caller has one path for each. The position stays in memory only.
 */
export function currentPosition(): Promise<PositionResult> {
  return new Promise((resolve) => {
    if (!supportedNow()) return resolve({ ok: false, reason: 'unsupported' });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ ok: true, lat: coords.latitude, lng: coords.longitude }),
      (error) => resolve({ ok: false, reason: failureFor(error.code) }),
      { enableHighAccuracy: true, timeout: WAIT_MS, maximumAge: REUSE_MS },
    );
  });
}
