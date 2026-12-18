'use client';

import { MapPin } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { LocatedAddress } from '@playpeak/shared';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { locateAddress } from './address-requests';
import { currentPosition, useCanLocate } from './device-location';
import { FAILURE_MESSAGE, foundMessage } from './location-messages';

interface Note {
  text: string;
  failed: boolean;
}

/**
 * "Use my location" for the address form (spec 002). Nothing is asked of the browser until the button is pressed.
 * It fills only what the form is told to: the caller decides where `found` goes.
 */
export function UseMyLocation({ onFound }: { onFound: (found: LocatedAddress) => void }) {
  const supported = useCanLocate();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note | null>(null);
  // An answer that arrives after the form has gone is dropped, not applied to a form that is not there.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => void (mounted.current = false);
  }, []);

  if (!supported) return null;

  async function press() {
    setBusy(true);
    setNote(null);
    const finish = (next: Note) => {
      if (!mounted.current) return;
      setBusy(false);
      setNote(next);
    };
    const position = await currentPosition();
    if (!position.ok) return finish({ text: FAILURE_MESSAGE[position.reason], failed: true });
    const result = await locateAddress({ lat: position.lat, lng: position.lng });
    if (!result.ok) return finish({ text: result.message, failed: true });
    if (mounted.current) onFound(result.data);
    finish({ text: foundMessage(result.data), failed: false });
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button type="button" variant="secondary" size="small" loading={busy} onClick={press}>
        {busy ? null : <MapPin className="size-5" aria-hidden="true" />}
        {busy ? 'Finding your location' : 'Use my location'}
      </Button>
      <p className="text-[0.9375rem] text-ink-soft">
        Fills in the city, state and PIN code from where you are. Your location is not saved. Search
        by{' '}
        <a href="https://locationiq.com" target="_blank" rel="noreferrer">
          LocationIQ.com
        </a>
        ; map data from{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          OpenStreetMap contributors
        </a>
        .
      </p>
      {/* Always present, so a screen reader announces the text when it appears. */}
      <p
        role="status"
        className={cn(
          'text-[0.9375rem]',
          note?.failed ? 'text-red' : 'text-ink',
          !note && 'sr-only',
        )}
      >
        {note?.text}
      </p>
    </div>
  );
}
