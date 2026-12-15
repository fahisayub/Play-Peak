import { cn } from '@/lib/utils';

interface ProductImageProps {
  src: string | null;
  alt: string;
  className?: string;
  priority?: boolean;
  width?: number;
  height?: number;
}

/**
 * The one place a product picture is drawn, so the way it is served can change in one file. The picture is
 * always shown whole on the card colour, never cropped through the box art (DESIGN.md section 8).
 */
export function ProductImage({ src, alt, className, priority, width, height }: ProductImageProps) {
  if (!src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn('aspect-square w-full rounded-field bg-paper-2', className)}
      />
    );
  }
  return (
    // A plain image: the pictures come from the storage adapter's address, which Next's image proxy is not set up for.
    <img
      src={src}
      alt={alt}
      width={width ?? 1200}
      height={height ?? 1200}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
      className={cn('aspect-square w-full object-contain', className)}
    />
  );
}
