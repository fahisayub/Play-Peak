import { z } from 'zod';
import { PAGE_SIZES } from '../limits';
import { ORDER_STATUSES } from '../order-status';
import { giftOptionSchema } from './gift';
import { objectId, pageQuery } from './common';

export const PAYMENT_SIMULATIONS = ['success', 'failure', 'delayed'] as const;

/**
 * Prices are never read from the request; the server prices the cart itself. `expectedTotalMinor` is the total the
 * shopper was shown: if the server's total differs the order is refused, so what is charged is what was shown (BUN-12).
 * `gift` is the wrap style and message only; its ₹49 is added by the server (GIFT-4).
 */
export const createOrderBody = z.object({
  addressId: objectId,
  expectedTotalMinor: z.number().int().min(1),
  gift: giftOptionSchema.optional(),
  idempotencyKey: z.uuid('Something went wrong. Please try again.'),
  payment: z.object({
    provider: z.string().min(1).max(40),
    simulate: z.enum(PAYMENT_SIMULATIONS).optional(),
  }),
});

export const ordersQuery = pageQuery(PAGE_SIZES.orders.default, PAGE_SIZES.orders.max);
export const providerParams = z.object({ provider: z.string().min(1).max(40) });
export const orderStatusSchema = z.enum(ORDER_STATUSES);

export type CreateOrderBody = z.infer<typeof createOrderBody>;
export type OrdersQuery = z.infer<typeof ordersQuery>;
