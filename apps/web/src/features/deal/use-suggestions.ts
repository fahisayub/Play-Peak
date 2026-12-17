'use client';

import { useEffect, useState } from 'react';
import { readSuggestions } from './deal-requests';
import type { SuggestionsData } from './deal-types';

/**
 * Asks for games to suggest while the cart holds exactly one board game, and asks again whenever the cart changes
 * (`signature` is a short summary of its lines). Null while loading, when there is nothing to ask, or when it fails:
 * the prompt then shows only its words and the link, never an error.
 */
export function useSuggestions(wanted: boolean, signature: string): SuggestionsData | null {
  const [found, setFound] = useState<{ signature: string; data: SuggestionsData } | null>(null);

  useEffect(() => {
    if (!wanted) return;
    let stale = false;
    readSuggestions().then((result) => {
      if (!stale && result.ok) setFound({ signature, data: result.data });
    });
    return () => {
      stale = true;
    };
  }, [wanted, signature]);

  // Suggestions for an earlier cart are never shown against a newer one.
  return wanted && found?.signature === signature ? found.data : null;
}
