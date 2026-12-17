import { formatMinor, type GiftWrapCopy } from '@playpeak/shared';
import {
  ORDER_MESSAGE_LABEL,
  ORDER_NO_MESSAGE,
  TEAM_HEADING,
  TEAM_MESSAGE_LABEL,
  orderWrapHeading,
} from './gift-copy';

interface OrderGiftNoteProps {
  giftWrap: GiftWrapCopy;
  currency: string;
  /** The team's screen: a marked box that says what to do, with the words to write on the card. */
  forTeam?: boolean;
}

/** The wrap and message an order was paid with (GIFT-9). The message is plain text and is never read as markup. */
export function OrderGiftNote({ giftWrap, currency, forTeam = false }: OrderGiftNoteProps) {
  return (
    <section
      aria-label="Gift wrap"
      className="flex flex-col gap-2 rounded-card border-[1.5px] border-ink bg-yellow-tint p-4"
    >
      <h2 className="text-xl">{forTeam ? TEAM_HEADING : orderWrapHeading(giftWrap.label)}</h2>
      {forTeam ? (
        <p>
          <span className="font-semibold">Style:</span> {giftWrap.label} (
          {formatMinor(giftWrap.priceMinor, currency)})
        </p>
      ) : null}
      <p className="text-[0.9375rem] font-semibold">
        {forTeam ? TEAM_MESSAGE_LABEL : ORDER_MESSAGE_LABEL}
      </p>
      {giftWrap.message ? (
        <p
          data-testid="gift-message"
          className="[overflow-wrap:anywhere] whitespace-pre-wrap font-heading text-lg"
        >
          {giftWrap.message}
        </p>
      ) : (
        <p className="text-ink-soft">{ORDER_NO_MESSAGE}</p>
      )}
    </section>
  );
}
