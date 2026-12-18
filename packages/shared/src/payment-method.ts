/** How a shopper paid, in plain words. `null` when the way is not known. */
const NAMES: Record<string, string> = {
  upi: 'UPI',
  card: 'Card',
  netbanking: 'Net banking',
  wallet: 'Wallet',
  emi: 'EMI',
};

const OTHER = 'Online payment';

export function paymentMethodName(method: string | null | undefined): string | null {
  if (!method) return null;
  return NAMES[method] ?? OTHER;
}

/** The line on an order page: "Paid by UPI", "Paid by card". */
export function paidByLine(method: string | null | undefined): string | null {
  const name = paymentMethodName(method);
  if (!name) return null;
  if (name === OTHER) return 'Paid online';
  return `Paid by ${method === 'upi' || method === 'emi' ? name : name.toLowerCase()}`;
}
