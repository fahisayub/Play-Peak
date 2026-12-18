import Link from 'next/link';
import { BUNDLE_DEAL, formatMinor } from '@playpeak/shared';
import { ProductDealNote } from '@/features/deal/product-deal-note';
import type { ProductDetailData } from './catalogue-types';
import { BuyBox } from './buy-box';
import { playersValue, playTimeValue } from './catalogue-format';
import { Rating } from './rating';
import { SmallPartsWarning } from './small-parts-warning';
import { StageBadge } from './stage-badge';

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[0.9375rem] text-ink-soft">{label}</dt>
      <dd className="mt-1 font-semibold">{children}</dd>
    </div>
  );
}

/** Everything beside the picture, in the order docs/SCREENS.md gives: name, price, stage, facts, warning, buy, description. */
export function ProductDetails({ product }: { product: ProductDetailData }) {
  return (
    <div className="flex flex-col gap-3 md:gap-4">
      <h1>{product.name}</h1>
      <p className="font-heading text-[2.125rem] font-bold leading-[1.1] tabular-nums">
        {formatMinor(product.priceMinor, product.currency)}
      </p>
      {product.category.slug === BUNDLE_DEAL.categorySlug ? (
        <ProductDealNote productId={product.id} priceMinor={product.priceMinor} />
      ) : null}
      <Rating average={product.ratingAverage} count={product.ratingCount} />
      <div className="flex flex-wrap items-center gap-3">
        <StageBadge minAge={product.minAge} />
        <span>Ages {product.boxAge}+ on the box</span>
      </div>
      <dl className="grid grid-cols-2 gap-3 border-y border-rule py-3.5 md:grid-cols-3">
        <Fact label="Players">{playersValue(product.minPlayers, product.maxPlayers)}</Fact>
        <Fact label="Play time">{playTimeValue(product.playTimeMin, product.playTimeMax)}</Fact>
        <Fact label="Availability">{product.inStock ? 'In stock' : 'Out of stock'}</Fact>
      </dl>
      {product.hasSmallParts ? <SmallPartsWarning /> : null}
      {/* Pinned to the bottom on a phone, unless the cookie banner is open or the screen is under 600px tall. */}
      <div className="max-md:sticky max-md:bottom-0 max-md:z-10 max-md:border-t max-md:border-rule max-md:bg-paper max-md:pb-1 max-md:pt-3 max-md:[@media(max-height:37.5rem)]:static max-md:[[data-consent-open]_&]:static">
        <BuyBox
          productId={product.id}
          slug={product.slug}
          inStock={product.inStock}
          stock={product.stock}
        />
      </div>
      <p className="max-w-[62ch] whitespace-pre-line">{product.description}</p>
      <p className="text-[0.9375rem] text-ink-soft">
        By {product.brand}. More in{' '}
        <Link href={`/category/${product.category.slug}`}>{product.category.name}</Link>.
      </p>
    </div>
  );
}
