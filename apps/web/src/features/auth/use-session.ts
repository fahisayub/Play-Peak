'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchSession } from './auth-requests';
import { SESSION_CHANGED } from './auth-paths';
import type { Identity } from './session-types';

export type SessionState =
  { status: 'loading' } | { status: 'signed-out' } | { status: 'signed-in'; user: Identity };

/** The signed-in person for client components such as the header. Checks again after a log in or log out. */
export function useSession(): SessionState {
  const [state, setState] = useState<SessionState>({ status: 'loading' });

  const load = useCallback(() => {
    fetchSession().then(
      (user) => setState(user ? { status: 'signed-in', user } : { status: 'signed-out' }),
      // A failed check must not look like a log out of a real person: show the signed-out header.
      () => setState({ status: 'signed-out' }),
    );
  }, []);

  useEffect(() => {
    load();
    window.addEventListener(SESSION_CHANGED, load);
    return () => window.removeEventListener(SESSION_CHANGED, load);
  }, [load]);

  return state;
}
