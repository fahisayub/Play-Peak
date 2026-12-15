const GTIN_LENGTHS = [8, 12, 13, 14];

/** A barcode is 8, 12, 13 or 14 digits and its last digit is a check digit. */
export function isValidGtin(value: string): boolean {
  if (!/^\d+$/.test(value) || !GTIN_LENGTHS.includes(value.length)) return false;
  const digits = [...value].map(Number);
  const check = digits.pop() as number;
  const sum = digits
    .reverse()
    .reduce((total, digit, index) => total + digit * (index % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}
