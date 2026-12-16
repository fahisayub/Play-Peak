import { Star } from 'lucide-react';

/** One review's rating as five stars; the number is also in words for people who cannot see them. */
export function StarsLine({ rating }: { rating: number }) {
  return (
    <p className="flex items-center gap-px">
      <span className="sr-only">{rating} out of 5 stars</span>
      {[1, 2, 3, 4, 5].map((position) => (
        <Star
          key={position}
          className={position <= rating ? 'size-4 fill-ink' : 'size-4'}
          aria-hidden="true"
        />
      ))}
    </p>
  );
}
