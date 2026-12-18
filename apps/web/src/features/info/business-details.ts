/**
 * Details only the owner can supply (docs/CONTENT.md, text in square brackets). They stay in square brackets, and
 * the pages mark them, until the real ones are filled in here, once, before real sales.
 */
export const BUSINESS = {
  nameAndAddress: '[business name and address]',
  contactEmail: '[contact email]',
  replyDays: '[number]',
  grievanceOfficer: '[name of grievance officer]',
} as const;

/** True for a value still in square brackets. */
export const isPlaceholder = (value: string): boolean => /^\[.*\]$/.test(value);
