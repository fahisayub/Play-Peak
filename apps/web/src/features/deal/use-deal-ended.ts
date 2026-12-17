'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * True from the moment a change took the deal away (a game was removed) until it applies again, so the cart can
 * say plainly that it ended and how to get it back (BUN-8). It is never true on first load.
 */
export function useDealEnded(applied: boolean): boolean {
  const [ended, setEnded] = useState(false);
  const was = useRef(applied);

  useEffect(() => {
    if (applied) setEnded(false);
    else if (was.current) setEnded(true);
    was.current = applied;
  }, [applied]);

  return ended && !applied;
}
