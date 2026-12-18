/** What each line on a payment's timeline says, in words staff read. */
export const EVENT_WORDS: Record<string, string> = {
  started: 'Payment started',
  paid: 'Paid',
  failed: 'Not completed',
  refund_due: 'Refund due',
  refunded: 'Refund paid out',
  refund_failed: 'The provider could not pay the refund',
  refunded_outside: 'Refunded outside the shop',
  checked: 'Checked with the provider',
  refund_retried: 'Refund tried again',
};
