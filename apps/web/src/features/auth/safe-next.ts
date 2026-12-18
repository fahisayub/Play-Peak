const hasControlCharacter = (text: string): boolean =>
  [...text].some((char) => char.charCodeAt(0) < 32);

/**
 * Where to go after logging in. Only an address on this site is accepted, so a crafted link cannot
 * send someone elsewhere (docs/SCREENS.md, Access).
 */
export function safeNextPath(next: string | null | undefined, fallback = '/'): string {
  if (!next || !next.startsWith('/')) return fallback;
  if (next.startsWith('//') || next.includes('\\') || hasControlCharacter(next)) return fallback;
  return next;
}

export const logInAddress = (next: string): string => `/log-in?next=${encodeURIComponent(next)}`;
