/** Tells the header (and any product page) that the cart changed, so they ask the API again. */
export const CART_CHANGED = 'playpeak:cart-changed';

export const announceCartChange = (): boolean => window.dispatchEvent(new Event(CART_CHANGED));
