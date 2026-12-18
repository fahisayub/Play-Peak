import { STOCK_HOLD_MINUTES } from '@playpeak/shared';
import { AppError } from '../../platform/http/app-error';
import type { ProductStockRecord } from '../products';
import { freeUnits } from './cart.presenter';

/** What to tell a shopper whose game is being paid for by someone else. */
export function reservedMessage(name: string, free: number): string {
  if (free < 1)
    return `Someone else is paying for the last ${name}. If they don't finish, it will be available again within ${STOCK_HOLD_MINUTES} minutes.`;
  const verb = free === 1 ? 'is' : 'are';
  return `Someone else is paying for some of the ${name}. ${free} ${verb} free right now. Choose fewer, or try again in ${STOCK_HOLD_MINUTES} minutes.`;
}

/** Throws unless the shopper can have this many of the game now, saying which kind of short it is. */
export function assertCanBuy(product: ProductStockRecord, quantity: number): void {
  if (product.archived || product.stock < 1)
    throw new AppError('PRODUCT_UNAVAILABLE', 'This game is not available now.');
  if (quantity > product.stock)
    throw new AppError('OUT_OF_STOCK', `Only ${product.stock} left. Choose fewer.`);
  const free = freeUnits(product);
  if (quantity > free) throw new AppError('STOCK_RESERVED', reservedMessage(product.name, free));
}
