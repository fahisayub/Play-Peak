import { Star, StarHalf } from 'lucide-react';

const POSITIONS = [1, 2, 3, 4, 5];

/** Rounded to the nearest half, as the design asks. */
export const nearestHalf = (value: number): number => Math.round(value * 2) / 2;

function StarIcon({ position, filled }: { position: number; filled: number }) {
  if (filled >= position) return <Star className="size-4 fill-yellow" aria-hidden="true" />;
  if (filled >= position - 0.5) {
    return (
      <span className="relative inline-flex">
        <Star className="size-4" aria-hidden="true" />
        <StarHalf className="absolute inset-0 size-4 fill-yellow" aria-hidden="true" />
      </span>
    );
  }
  return <Star className="size-4" aria-hidden="true" />;
}

function NoReviews() {
  return (
    <p className="flex items-center gap-1.5 text-[0.9375rem] text-ink-soft">
      <span className="inline-flex gap-px" aria-hidden="true">
        {POSITIONS.map((position) => (
          <Star key={position} className="size-4" />
        ))}
      </span>
      <span>No reviews yet</span>
    </p>
  );
}

/**
 * Five yellow-filled, ink-outlined stars with the number and the count in words for people who cannot see
 * the stars. The short form ("4.5 (12)") is for cards, which also show five empty stars and "No reviews
 * yet" so every card has the same row. Elsewhere nothing is shown until a product has a published review.
 */
export function Rating({
  average,
  count,
  short = false,
}: {
  average: number | null;
  count: number;
  short?: boolean;
}) {
  if (average === null || count === 0) return short ? <NoReviews /> : null;
  const filled = nearestHalf(average);
  const words = `${average} out of 5, ${count} ${count === 1 ? 'review' : 'reviews'}`;
  return (
    <p className="flex items-center gap-1.5 text-[0.9375rem]">
      <span className="inline-flex gap-px" aria-hidden="true">
        {POSITIONS.map((position) => (
          <StarIcon key={position} position={position} filled={filled} />
        ))}
      </span>
      <span className="sr-only">{words}</span>
      <span aria-hidden="true">{short ? `${average} (${count})` : words}</span>
    </p>
  );
}
