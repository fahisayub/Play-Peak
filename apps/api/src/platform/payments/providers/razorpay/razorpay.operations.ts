import type { CheckResult, RefundRequest, StartedPayment } from '../../payment.port';
import type { RazorpayClient } from './razorpay.client';
import { RazorpayError } from './razorpay.client';
import { chargeOf, type RazorpayPayment } from './razorpay.mapping';

interface OrderPayments {
  items: RazorpayPayment[];
}

/** The Razorpay calls behind our interface, each a small function over one client. */
export function createRazorpayOperations(client: RazorpayClient) {
  /** Takes money a bank has only set aside, for exactly the amount we asked for. */
  const capture = (payment: StartedPayment, found: RazorpayPayment) =>
    client.post<RazorpayPayment>(
      `/v1/payments/${found.id}/capture`,
      { amount: payment.amountMinor, currency: payment.currency },
      { retry: true },
    );

  async function resultFor(
    payment: StartedPayment,
    found: RazorpayPayment | undefined,
    canCapture: boolean,
  ): Promise<CheckResult> {
    if (found?.status === 'captured') return { state: 'paid', charge: chargeOf(found) };
    if (found?.status === 'authorized' && canCapture) {
      return { state: 'paid', charge: chargeOf(await capture(payment, found)) };
    }
    return { state: 'open' };
  }

  async function check(payment: StartedPayment, options: { capture: boolean }) {
    const { items } = await client.get<OrderPayments>(`/v1/orders/${payment.providerRef}/payments`);
    const best =
      items.find((item) => item.status === 'captured') ??
      items.find((item) => item.status === 'authorized');
    return resultFor(payment, best, options.capture);
  }

  return {
    check,
    refund: createRefund(client),
    resultFor,
    payment: (id: string) => client.get<RazorpayPayment>(`/v1/payments/${id}`),
    createOrder: createOrderOnce(client),
  };
}

/** Refunds, safe to repeat: the idempotency key makes a second ask return the first refund. */
function createRefund(client: RazorpayClient) {
  /** Finds the charge to refund when we were not told its id. */
  async function chargeIdFor(request: RefundRequest): Promise<string> {
    if (request.providerPaymentRef) return request.providerPaymentRef;
    const { items } = await client.get<OrderPayments>(`/v1/orders/${request.providerRef}/payments`);
    const taken = items.find((item) => item.status === 'captured' || item.status === 'refunded');
    if (!taken) throw new Error('There is no charge to refund yet.');
    return taken.id;
  }

  /** Razorpay says "already refunded" as an error; for us that is the answer we wanted. */
  async function earlierRefund(chargeId: string): Promise<string | null> {
    const refunds = await client.get<{ items: { id: string }[] }>(
      `/v1/payments/${chargeId}/refunds`,
    );
    return refunds.items[0]?.id ?? null;
  }

  async function refund(request: RefundRequest) {
    const chargeId = await chargeIdFor(request);
    try {
      const made = await client.post<{ id: string }>(
        `/v1/payments/${chargeId}/refund`,
        {
          amount: request.amountMinor,
          speed: 'normal',
          receipt: request.idempotencyKey.slice(0, 40),
        },
        { retry: true, headers: { 'X-Refund-Idempotency': request.idempotencyKey } },
      );
      return { status: 'refunded' as const, refundRef: made.id };
    } catch (error) {
      if (!(error instanceof RazorpayError) || !/refunded/i.test(error.description)) throw error;
      const refundRef = await earlierRefund(chargeId);
      if (!refundRef) throw error;
      return { status: 'refunded' as const, refundRef };
    }
  }

  return refund;
}

/** Asking twice for the same receipt answers with the first order, so a repeated ask never makes a second one. */
function createOrderOnce(client: RazorpayClient) {
  return async (body: { receipt: string; [key: string]: unknown }) => {
    try {
      return await client.post<{ id: string }>('/v1/orders', body);
    } catch (error) {
      if (!(error instanceof RazorpayError) || error.status !== 400) throw error;
      const found = await client.get<{ items: { id: string }[] }>(
        `/v1/orders?receipt=${encodeURIComponent(body.receipt)}`,
      );
      const first = found.items[0];
      if (!first) throw error;
      return first;
    }
  };
}
