/** How a shopper paid, in the words an order page uses: "Paid by UPI". `null` when the way is not known. */
const WORDS: Record<string, string> = {
  upi: 'UPI',
  card: 'card',
  netbanking: 'net banking',
  wallet: 'wallet',
  emi: 'EMI',
};

export function paidByLine(method: string | null | undefined): string | null {
  if (!method) return null;
  return `Paid by ${WORDS[method] ?? 'an online payment'}`;
}
