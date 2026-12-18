import { cn } from '@/lib/utils';
import type { ProductCardData } from './catalogue-types';
import { ProductCard } from './product-card';
import { Skeleton } from '@/components/ui/skeleton';

/** 2 columns on phones, 3 from `md`, 4 from `xl`; a narrower grid beside the filters keeps 3 (docs/DESIGN.md section 4). */
const GRID = 'grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6 xl:grid-cols-4';

export function ProductGrid({
  products,
  className,
  priorityCount = 0,
}: {
  products: ProductCardData[];
  className?: string;
  priorityCount?: number;
}) {
  return (
    <ul className={cn(GRID, className)}>
      {products.map((product, index) => (
        <ProductCard
          key={product.id}
          product={product}
          index={index}
          priority={index < priorityCount}
        />
      ))}
    </ul>
  );
}

/** Twelve outlined cards in the final shape, shown while the results load. */
export function GridSkeleton({ count = 12, className }: { count?: number; className?: string }) {
  return (
    <ul className={cn(GRID, className)} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <li key={index} className="flex flex-col gap-2.5 rounded-card bg-card p-3.5 shadow-card">
          <Skeleton className="aspect-square w-full" />
          <Skeleton className="h-6 w-4/5" />
          <Skeleton className="h-6 w-1/3" />
          <Skeleton className="h-16 w-full" />
        </li>
      ))}
    </ul>
  );
}
