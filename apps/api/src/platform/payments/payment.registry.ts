import type { PaymentProvider } from './payment.port';

export interface PaymentRegistry {
  /** Providers that can take this country and currency, for the checkout panel. */
  available(where: { country: string; currency: string }): PaymentProvider[];
  get(id: string): PaymentProvider | undefined;
}

/** Which providers are on is a setting (`ENABLED_PAYMENT_PROVIDERS`); an unknown name stops start-up. */
export function createPaymentRegistry(
  enabled: readonly string[],
  all: Record<string, () => PaymentProvider>,
): PaymentRegistry {
  const providers = new Map<string, PaymentProvider>();
  for (const id of enabled) {
    const create = all[id];
    if (!create)
      throw new Error(
        `Payment provider "${id}" is not available. Known: ${Object.keys(all).join(', ')}.`,
      );
    providers.set(id, create());
  }
  return {
    available: (where) => [...providers.values()].filter((provider) => provider.supports(where)),
    get: (id) => providers.get(id),
  };
}
