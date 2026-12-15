import { z } from 'zod';
import { CART_LIMITS } from '../limits';

export const putCartItemBody = z.object({
  quantity: z
    .number({ error: 'Choose how many.' })
    .int()
    .min(1, 'Choose at least 1.')
    .max(CART_LIMITS.quantity, `You can add up to ${CART_LIMITS.quantity} of one game.`),
});

export const CART_PROBLEMS = ['PRICE_CHANGED', 'NOT_ENOUGH_STOCK', 'UNAVAILABLE'] as const;
export type CartProblem = (typeof CART_PROBLEMS)[number];
