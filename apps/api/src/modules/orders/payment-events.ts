import type { IncomingHttpHeaders } from 'node:http';
import { DEFAULT_COUNTRY, DEFAULT_CURRENCY } from '@playpeak/shared';
import { AppError } from '../../platform/http/app-error';
import type { WebhookEvent } from '../../platform/payments/payment.port';
import type { PaymentRecord } from '../payments';
import type { CheckoutDeps } from './checkout.deps';
import { completeCheckout } from './complete-checkout';
import { handleRefundEvent } from './refund-events';
import { startedPayment } from './started-payment';

/** Unrelated events are acknowledged once they are this old, so they can never get our webhook switched off. */
const KNOWN_AFTER_MS = 15 * 60_000;

/** The providers that can take this shop's country and money, for the checkout panel. */
export function availableProviders(
  deps: CheckoutDeps,
): { id: string; label: string; mode: string }[] {
  return deps.registry
    .available({ country: DEFAULT_COUNTRY, currency: DEFAULT_CURRENCY })
    .map(({ id, label, mode }) => ({ id, label, mode }));
}

type Waiting = Extract<WebhookEvent, { providerRef: string }>;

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

/** Something changed: ask the provider, then act on its answer the way a webhook that said "paid" would. */
async function recheck(deps: CheckoutDeps, payment: PaymentRecord, event: Waiting) {
  const provider = deps.registry.get(payment.provider);
  const started = startedPayment(payment);
  if (!provider || !started || (payment.status !== 'pending' && payment.status !== 'failed'))
    return;
  // Money a bank has only set aside is taken only for a payment we are still waiting on.
  const result = await provider.check(started, { capture: payment.status === 'pending' });
  if (result.state !== 'paid') return;
  const mark = { provider: provider.id, eventId: event.eventId };
  await completeCheckout(deps, payment.id, { event: mark, charge: result.charge });
}

/** An event for an order we do not know: wait for our record if it is young, otherwise it is not ours. */
function unknownPayment(deps: CheckoutDeps, event: Waiting): void {
  const age = deps.now().getTime() - (event.at ?? deps.now()).getTime();
  if (age <= KNOWN_AFTER_MS) throw new AppError('INTERNAL', 'The payment is not known yet.');
  deps.report('A provider sent an event for a payment that is not ours.', {});
}

async function applyToPayment(deps: CheckoutDeps, payment: PaymentRecord, event: Waiting) {
  if (event.kind === 'failed') return applyFailure(deps, payment, event);
  if (event.kind === 'recheck') return recheck(deps, payment, event);
  await completeCheckout(deps, payment.id, {
    event: { provider: payment.provider, eventId: event.eventId },
    ...(event.charge ? { charge: event.charge } : {}),
  });
}

/**
 * A provider told us something about a payment (docs/API.md §6). Checks the signature, then does the same work the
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
  if (!event) return;
  if (event.kind === 'refund') return handleRefundEvent(deps, provider.id, event);
  const payment = await deps.payments.findByProviderRef(provider.id, event.providerRef);
  if (!payment) return unknownPayment(deps, event);
  await applyToPayment(deps, payment, event);
}
