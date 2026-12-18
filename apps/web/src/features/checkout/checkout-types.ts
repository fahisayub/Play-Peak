import type { ComponentType } from 'react';
import type { OrderData } from '@/features/orders/order-types';

export interface ProviderData {
  id: string;
  label: string;
  /** `demo` moves no money, `test` is a real gateway with test keys, `live` takes real money. */
  mode: 'demo' | 'test' | 'live';
}

/** What the shopper picked in the payment panel. `simulate` is read only by the test payment. */
export interface PaymentChoice {
  provider: string;
  simulate?: 'success' | 'failure';
}

/** What `POST /orders` answers when it did not fail (docs/API.md section 6). */
export type PlacedData =
  | { status: 'completed'; order: OrderData }
  | {
      status: 'requires_action';
      paymentId: string;
      provider: string;
      clientData: Record<string, string>;
    }
  | { status: 'processing'; paymentId: string };

export type PaymentState = 'pending' | 'completed' | 'failed' | 'refund_pending' | 'refunded';

/** The payment the shopper started and has not finished (`GET /payments/open`). */
export interface OpenPaymentData {
  paymentId: string;
  createdAt: string;
}

export interface PaymentStatusData {
  status: PaymentState;
  orderId?: string;
}

/** What a provider's payment window brings back, or why there is nothing to bring. */
export type LaunchResult =
  { kind: 'proof'; proof: Record<string, string> } | { kind: 'closed' } | { kind: 'unavailable' };

/** Opens a provider's own payment window for a payment that needs a further step (spec 007, Q108). */
export type PaymentLauncher = (action: {
  paymentId: string;
  clientData: Record<string, string>;
}) => Promise<LaunchResult>;

export interface PaymentPanelProps {
  provider: ProviderData;
  value: PaymentChoice;
  onChange: (choice: PaymentChoice) => void;
}

export type PaymentPanel = ComponentType<PaymentPanelProps>;
