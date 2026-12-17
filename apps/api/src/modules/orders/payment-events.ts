import type { IncomingHttpHeaders } from 'node:http';
import { DEFAULT_COUNTRY, DEFAULT_CURRENCY, type PaymentStatus } from '@playpeak/shared';
import { AppError } from '../../platform/http/app-error';
import type { PaymentRecord } from '../payments';
import type { WebhookEvent } from '../../platform/payments/payment.port';
import type { CheckoutDeps } from './checkout.deps';
import { completeCheckout } from './complete-checkout';

export interface PaymentStatusView {
  status: PaymentStatus;
  orderId?: string;
}

/** The providers that can take this shop's country and money, for the checkout panel. */
export function availableProviders(deps: CheckoutDeps): { id: string; label: string }[] {
  return deps.registry
    .available({ country: DEFAULT_COUNTRY, currency: DEFAULT_CURRENCY })
    .map(({ id, label }) => ({ id, label }));
}

/** Where the shopper's own payment stands, so the confirming screen can follow it. Someone else's is not found. */
export async function paymentStatus(
  deps: CheckoutDeps,
  userId: string,
  paymentId: string,
): Promise<PaymentStatusView> {
  const payment = await deps.payments.findOwned(userId, paymentId);
  if (!payment) throw new AppError('NOT_FOUND', "We couldn't find that payment.");
  if (payment.status !== 'completed') return { status: payment.status };
  const order = await deps.orders.findByPaymentId(payment.id);
  return { status: payment.status, ...(order ? { orderId: order.id } : {}) };
}

async function applyFailure(
  deps: CheckoutDeps,
  payment: PaymentRecord,
  event: Extract<WebhookEvent, { kind: 'failed' }>,
) {
  await deps.database.runInTransaction(async (tx) => {
    const mark = { provider: payment.provider, eventId: event.eventId, paymentId: payment.id };
    if (!(await deps.payments.recordEvent(mark, tx))) return;
    if (await deps.payments.markFailed(payment.id, event.reason, tx)) {
      await deps.products.releaseStock(payment.items, payment.id, tx);
    }
  });
}

/**
 * A provider told us something about a payment (API.md §6). Checks the signature, then does the same work the
 * shopper's own request would. Repeats are answered with success and change nothing.
 */
export async function handleWebhook(
  deps: CheckoutDeps,
  providerId: string,
  request: { rawBody: Buffer; headers: IncomingHttpHeaders },
): Promise<void> {
  const provider = deps.registry.get(providerId);
  if (!provider) throw new AppError('NOT_FOUND', "We couldn't find that.");
  let event: WebhookEvent | null;
  try {
    event = provider.parseWebhook(
      request.rawBody,
      request.headers as Record<string, string | undefined>,
    );
  } catch {
    throw new AppError('VALIDATION_ERROR', 'The signature is not valid.');
  }
  if (!event || event.kind === 'refund' || event.kind === 'recheck') return;
  const payment = await deps.payments.findByProviderRef(provider.id, event.providerRef);
  // Not known yet: the reference may not be saved a moment after we asked. An error makes the provider try again.
  if (!payment) throw new AppError('INTERNAL', 'The payment is not known yet.');
  if (event.kind === 'failed') return applyFailure(deps, payment, event);
  await completeCheckout(deps, payment.id, {
    event: { provider: provider.id, eventId: event.eventId },
    ...(event.charge ? { charge: event.charge } : {}),
  });
}
