import Link from 'next/link';
import { formatMinor } from '@playpeak/shared';
import { cn } from '@/lib/utils';
import type { ProductCardData } from './catalogue-types';
import { playersValue, playTimeValue } from './catalogue-format';
import { ProductImage } from './product-image';
import { Rating } from './rating';
import { SmallPartsWarning } from './small-parts-warning';
import { StageBadge } from './stage-badge';

/** The fit block: the stage, then labelled Players and Play time. Labels are words, never icons alone (DESIGN.md section 5). */
function FitBlock({ product }: { product: ProductCardData }) {
  return (
    <div className="flex flex-col gap-2 border-t border-rule pt-2.5">
      <StageBadge minAge={product.minAge} />
      <dl className="grid grid-cols-2 gap-2 max-md:grid-cols-1">
        <div>
          <dt className="text-[14px] text-ink-soft">Players</dt>
          <dd className="font-semibold">{playersValue(product.minPlayers, product.maxPlayers)}</dd>
        </div>
        <div>
          <dt className="text-[14px] text-ink-soft">Play time</dt>
          <dd className="font-semibold">
            {playTimeValue(product.playTimeMin, product.playTimeMax)}
          </dd>
        </div>
      </dl>
    </div>
  );
}

interface ProductCardProps {
  product: ProductCardData;
  /** Position in the grid, for the staggered entrance (up to 12 cards). */
  index?: number;
  priority?: boolean;
}

/** The whole card is one link to the product (DESIGN.md section 5). */
export function ProductCard({ product, index = 0, priority }: ProductCardProps) {
  return (
    <li
      className="animate-card-in min-w-0"
      style={{ '--i': Math.min(index, 11) } as React.CSSProperties}
    >
      <Link
        href={`/products/${product.slug}`}
        className={cn(
          'group flex h-full flex-col gap-2.5 rounded-control bg-card p-2.5 text-ink no-underline shadow-card md:rounded-card md:p-3.5',
          'transition-transform duration-[var(--duration-base)] ease-[var(--ease-out)] hover:-translate-y-1',
        )}
      >
        <ProductImage
          src={product.imageUrl}
          alt={product.name}
          priority={priority}
          className="rounded-field mix-blend-multiply transition-transform duration-[var(--duration-slow)] ease-[var(--ease-out)] group-hover:scale-105"
        />
        <h3 className="text-[17px] md:text-xl">{product.name}</h3>
        <p className="text-[19px] font-semibold tabular-nums">
          {formatMinor(product.priceMinor, product.currency)}
        </p>
        <Rating average={product.ratingAverage} count={product.ratingCount} short />
        <FitBlock product={product} />
        {product.hasSmallParts ? <SmallPartsWarning /> : null}
        {product.inStock ? null : (
          <p className="self-start rounded-full bg-disabled px-3 py-1 text-[15px] font-semibold">
            Out of stock
          </p>
        )}
      </Link>
    </li>
  );
}
