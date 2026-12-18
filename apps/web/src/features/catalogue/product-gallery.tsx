'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';
import type { ProductPicture } from './catalogue-types';
import { ProductImage } from './product-image';

const FADE_MS = 140;

/**
 * The main picture and its thumbnails. Changing the picture fades it out and back in (280 ms in all, docs/DESIGN.md
 * section 7). On a phone the frame is 4:3 so the price and stage stay above the pinned button, and the
 * picture is still shown whole.
 */
export function ProductGallery({ pictures, name }: { pictures: ProductPicture[]; name: string }) {
  const [index, setIndex] = useState(0);
  const [fading, setFading] = useState(false);
  const current = pictures[index] ?? pictures[0];

  function choose(next: number) {
    if (next === index) return;
    setFading(true);
    setTimeout(() => {
      setIndex(next);
      setFading(false);
    }, FADE_MS);
  }

  return (
    <div>
      <div className="rounded-card bg-card p-2 shadow-card md:p-4">
        <ProductImage
          src={current?.url ?? null}
          alt={current?.alt ?? name}
          sizes="(min-width: 768px) 560px, 100vw"
          width={current?.width}
          height={current?.height}
          priority
          className={cn(
            'max-md:aspect-[4/3] transition-opacity duration-[140ms] ease-linear motion-reduce:transition-none',
            fading ? 'opacity-0' : 'opacity-100',
          )}
        />
      </div>
      {pictures.length > 1 ? (
        <ul className="mt-2 flex flex-wrap gap-2.5 md:mt-3" aria-label="Pictures">
          {pictures.map((picture, position) => (
            <li key={picture.url}>
              <button
                type="button"
                aria-pressed={position === index}
                aria-label={`Show picture ${position + 1} of ${pictures.length}`}
                onClick={() => choose(position)}
                className="size-[60px] rounded-field border-2 border-rule bg-card p-1 transition-transform duration-[var(--duration-fast)] ease-[var(--ease-out)] active:scale-[0.94] aria-pressed:border-ink md:size-[76px]"
              >
                <ProductImage
                  src={picture.url}
                  alt=""
                  sizes="76px"
                  className="size-full"
                  width={picture.width}
                  height={picture.height}
                />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
