import { addressLines, showPhone } from '@/features/addresses/address-types';
import type { OrderData } from './order-types';

/** The address copied onto the order, so later edits to the saved one do not change it. */
export function OrderAddress({ address }: { address: OrderData['address'] }) {
  const [name, ...rest] = addressLines(address);
  return (
    <address className="not-italic">
      <p className="font-semibold">{name}</p>
      {rest.map((line) => (
        <p key={line}>{line}</p>
      ))}
      <p className="text-ink-soft">{showPhone(address.phone)}</p>
    </address>
  );
}
