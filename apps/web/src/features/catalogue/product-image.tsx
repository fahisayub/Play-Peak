'use client';

import Image from 'next/image';
import { useState } from 'react';
import { cn } from '@/lib/utils';

interface ProductImageProps {
  src: string | null;
  alt: string;
  /** How wide the picture is drawn at each screen width, so a phone is sent a small copy (spec 006, docs/DESIGN.md section 4). */
  sizes: string;
  className?: string;
  priority?: boolean;
  width?: number;
  height?: number;
}

/**
 * The one place a product picture is drawn, so the way it is served can change in one file. Next.js makes copies
 * sized for the screen from the original in storage. If its image service cannot (a storage address it is not set
 * up for, or it is down), the original is shown as it is: a large picture is better than none. The picture is always
 * shown whole on the card colour, never cropped through the box art (docs/DESIGN.md section 8).
 */
export function ProductImage({
  src,
  alt,
  sizes,
  className,
  priority,
  width,
  height,
}: ProductImageProps) {
  const [failed, setFailed] = useState(false);
  const classes = cn('aspect-square w-full object-contain', className);
  if (!src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn('aspect-square w-full rounded-field bg-paper-2', className)}
      />
    );
  }
  if (failed) {
    return (
      // The fallback when the image service cannot serve the picture.
      <img src={src} alt={alt} width={width ?? 1200} height={height ?? 1200} className={classes} />
    );
  }
  return (
    <Image
      src={src}
      alt={alt}
      sizes={sizes}
      width={width ?? 1200}
      height={height ?? 1200}
      priority={priority}
      onError={() => setFailed(true)}
      className={classes}
    />
  );
}
