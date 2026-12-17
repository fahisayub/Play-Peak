import type { GiftStyleId } from '@playpeak/shared';

/**
 * The example photos for each wrap style (GIFT-7). They are stock photographs, not our own parcels, so every caption
 * says what the style is and what the photo shows, never that it is the exact parcel. Replace a file in
 * `public/gift-wrap/` with our own photo to swap it; the credits are in `public/gift-wrap/CREDITS.md`.
 */
export interface GiftPhoto {
  src: string;
  alt: string;
  caption: string;
}

export interface GiftStyleCopy {
  id: GiftStyleId;
  summary: string;
  photos: GiftPhoto[];
}

const photo = (name: string, alt: string, caption: string): GiftPhoto => ({
  src: `/gift-wrap/${name}.jpg`,
  alt,
  caption,
});

export const GIFT_STYLES: GiftStyleCopy[] = [
  {
    id: 'kraft',
    summary: 'Brown paper, twine or a ribbon. Plain and warm.',
    photos: [
      photo(
        'kraft-1',
        'A small box wrapped in brown paper with a pink ribbon and twine, seen from above.',
        'The whole gift: brown kraft paper tied with twine and a ribbon.',
      ),
      photo(
        'kraft-2',
        'Several gifts wrapped in brown paper and tied with dark ribbon.',
        'A few gifts together, to show the paper and the tied ribbon.',
      ),
      photo(
        'kraft-3',
        'A box in patterned brown paper with a red ribbon and a blank gift tag.',
        'Close up of the ribbon and the tag. Some wrap papers have a pattern; the tag is where your card sits.',
      ),
    ],
  },
  {
    id: 'party',
    summary: 'Bright paper and a big ribbon. Made for birthdays.',
    photos: [
      photo(
        'party-1',
        'Two gifts wrapped in colourful paper with large pink and turquoise ribbon bows.',
        'The whole gift: bright paper and a big ribbon bow.',
      ),
      photo(
        'party-2',
        'A purple gift box with a wide lilac ribbon and bow.',
        'Close up of the ribbon. Ribbon colours can differ from what you see.',
      ),
      photo(
        'party-3',
        'A gift wrapped in light brown paper with a pink ribbon, among small paper hearts.',
        'A softer look with a pink ribbon. The confetti is only for the photo; we do not add any.',
      ),
    ],
  },
  {
    id: 'peak',
    summary: 'Dark or gold paper with a ribbon. For a bigger moment.',
    photos: [
      photo(
        'peak-1',
        'A black gift box tied with a wide gold ribbon.',
        'The whole gift: dark paper and a gold ribbon.',
      ),
      photo(
        'peak-2',
        'A dark gift with a tan ribbon bow and a round gift tag.',
        'Close up of the bow and the round tag.',
      ),
      photo(
        'peak-3',
        'A flat gift box in gold patterned paper with a gold bow.',
        'Gold paper and a bow. Shine and pattern vary with the paper in stock.',
      ),
    ],
  },
];

/** The two general photos: the card that goes inside, and the wrapping being done by hand. */
export const NOTE_CARD_PHOTO = photo(
  'note-card',
  'Small blank cards and a wooden heart on rough cloth.',
  'Your message is written on a small card like these. It goes inside the wrap.',
);
export const BY_HAND_PHOTO = photo(
  'wrapping-by-hand',
  'A person tying an orange ribbon around a gift on a workbench.',
  'Gift wrapping being done by hand, ribbon last.',
);

export const styleCopy = (id: GiftStyleId): GiftStyleCopy =>
  GIFT_STYLES.find((style) => style.id === id) ?? GIFT_STYLES[0]!;
