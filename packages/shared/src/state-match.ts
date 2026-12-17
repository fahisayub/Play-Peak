import { INDIAN_STATES, type IndianState } from './indian-states';

/** Spellings that maps and older records use for a state or territory we list under another name. */
const ALIASES: Record<string, IndianState> = {
  'nct of delhi': 'Delhi',
  'national capital territory of delhi': 'Delhi',
  'delhi ncr': 'Delhi',
  orissa: 'Odisha',
  pondicherry: 'Puducherry',
  uttaranchal: 'Uttarakhand',
  'jammu and kashmir union territory': 'Jammu and Kashmir',
  'andaman and nicobar': 'Andaman and Nicobar Islands',
  'dadra and nagar haveli': 'Dadra and Nagar Haveli and Daman and Diu',
  'daman and diu': 'Dadra and Nagar Haveli and Daman and Diu',
  'dadra and nagar haveli and daman and diu': 'Dadra and Nagar Haveli and Daman and Diu',
};

/** Case, `&` versus "and", repeated spaces and a leading "State of" never matter. */
const normalise = (name: string): string =>
  name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^state of /, '');

const BY_NAME = new Map<string, IndianState>(INDIAN_STATES.map((s) => [normalise(s), s]));

/** The state or territory in our list that a name from outside means, or `null` when it is none of them. */
export function matchIndianState(name: string | null | undefined): IndianState | null {
  if (!name) return null;
  const key = normalise(name);
  return BY_NAME.get(key) ?? ALIASES[key] ?? null;
}
