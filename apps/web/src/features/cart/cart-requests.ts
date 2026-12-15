import { apiRequest, type ApiResult } from '@/lib/api/browser-request';
import { announceCartChange } from './cart-events';
import type { CartData } from './cart-types';

/** Runs a cart call and, when it worked, lets the header know. */
async function changing(call: Promise<ApiResult<CartData>>): Promise<ApiResult<CartData>> {
  const result = await call;
  if (result.ok) announceCartChange();
  return result;
}

export const readCart = () => apiRequest<CartData>('GET', '/api/v1/cart');
export const readCartCount = () => apiRequest<{ count: number }>('GET', '/api/v1/cart/count');

/** Sets the quantity (adds the game if it is new) and records today's price as seen. */
export const setCartQuantity = (productId: string, quantity: number) =>
  changing(apiRequest<CartData>('PUT', `/api/v1/cart/items/${productId}`, { quantity }));

export const removeFromCart = (productId: string) =>
  changing(apiRequest<CartData>('DELETE', `/api/v1/cart/items/${productId}`));

export const clearCart = () => changing(apiRequest<CartData>('DELETE', '/api/v1/cart'));
