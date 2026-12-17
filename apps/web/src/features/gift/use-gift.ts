import { useState } from 'react';
import { NO_GIFT, giftFeeMinor, needsStyle, type GiftChoice } from './gift-types';

/** The gift step's state, and what it means for the total and for whether the shopper may pay yet. */
export function useGift() {
  const [gift, setGift] = useState<GiftChoice>(NO_GIFT);
  return { gift, setGift, wrapMinor: giftFeeMinor(gift), waitingForStyle: needsStyle(gift) };
}
