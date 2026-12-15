'use client';

import { useEffect, useRef } from 'react';

/** The form-level error. It takes focus when it appears so a screen reader hears it. */
export function AuthMessage({ message }: { message: string | null }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (message) ref.current?.focus();
  }, [message]);
  if (!message) return null;
  return (
    <p
      ref={ref}
      tabIndex={-1}
      role="alert"
      className="rounded-field border border-rule bg-pink-tint p-3 text-ink focus-visible:outline-offset-2"
    >
      {message}
    </p>
  );
}
