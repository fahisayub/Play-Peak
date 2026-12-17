import { EXAMPLE_BADGE, PREVIEW_EMPTY, PREVIEW_LABEL } from './gift-copy';
import { NOTE_CARD_PHOTO } from './gift-photos';

/** The card as it will read, drawn from the words typed so far. Plain text only: it is never read as markup. */
export function GiftCardPreview({ message }: { message: string }) {
  const text = message.trim();
  return (
    <div className="flex flex-col gap-3">
      <figure className="flex flex-col gap-1.5">
        <figcaption className="text-[0.9375rem] text-ink-soft">{PREVIEW_LABEL}</figcaption>
        <div
          data-testid="gift-card-preview"
          className="min-h-24 rounded-card border-[1.5px] border-dashed border-ink-soft bg-yellow-tint p-4 font-heading text-lg [overflow-wrap:anywhere] whitespace-pre-wrap"
        >
          {text ? text : <span className="font-text text-base text-ink-soft">{PREVIEW_EMPTY}</span>}
        </div>
      </figure>
      <figure className="flex items-center gap-3">
        <img
          src={NOTE_CARD_PHOTO.src}
          alt={NOTE_CARD_PHOTO.alt}
          width={900}
          height={600}
          loading="lazy"
          decoding="async"
          className="aspect-[3/2] w-24 shrink-0 rounded-field bg-paper-2 object-contain"
        />
        <figcaption className="text-[0.9375rem] text-ink-soft">
          {NOTE_CARD_PHOTO.caption} <span className="whitespace-nowrap">({EXAMPLE_BADGE})</span>
        </figcaption>
      </figure>
    </div>
  );
}
