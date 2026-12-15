import type { ComponentType } from 'react';
import type { OrderData } from '@/features/orders/order-types';

export interface ProviderData {
  id: string;
  label: string;
}

/** What the shopper picked in the payment panel. `simulate` is read only by the test payment. */
export interface PaymentChoice {
  provider: string;
  simulate?: 'success' | 'failure';
}

/** What `POST /orders` answers when it did not fail (API.md section 6). */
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

export interface PaymentStatusData {
  status: PaymentState;
  orderId?: string;
}

export interface PaymentPanelProps {
  value: PaymentChoice;
  onChange: (choice: PaymentChoice) => void;
}

export type PaymentPanel = ComponentType<PaymentPanelProps>;
