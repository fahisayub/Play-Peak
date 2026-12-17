import { z } from 'zod';
import { CART_LIMITS } from '../limits';

export const putCartItemBody = z.object({
  quantity: z
    .number({ error: 'Choose how many.' })
    .int()
    .min(1, 'Choose at least 1.')
    .max(CART_LIMITS.quantity, `You can add up to ${CART_LIMITS.quantity} of one game.`),
});

/** `RESERVED` means there is stock, but other shoppers are paying for it right now (spec 007, RZP-16). */
export const CART_PROBLEMS = [
  'PRICE_CHANGED',
  'NOT_ENOUGH_STOCK',
  'RESERVED',
  'UNAVAILABLE',
] as const;

/** How long the units in a payment stay reserved for the shopper who pressed Pay. */
export const STOCK_HOLD_MINUTES = 15;
export type CartProblem = (typeof CART_PROBLEMS)[number];
