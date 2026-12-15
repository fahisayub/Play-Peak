/** Makes text safe to place inside a regular expression, so a search for "c++" or "(" cannot break a query. */
export const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
