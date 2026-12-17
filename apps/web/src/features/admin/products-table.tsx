import Link from 'next/link';
import { formatMinor } from '@playpeak/shared';
import { Button } from '@/components/ui/button';
import { ProductImage } from '@/features/catalogue/product-image';
import { AdminTable, Cell, th } from './admin-table';
import type { AdminProduct } from './product-types';
import { RemoveProductButton, RestoreProductButton } from './product-row-actions';
import { TAP_LINK } from '@/lib/tap-target';

/** Picture, name, category, price, stock and state, with the actions for each row. */
export function ProductsTable({
  products,
  onChanged,
}: {
  products: AdminProduct[];
  onChanged: () => void;
}) {
  return (
    <AdminTable label="Products">
      <thead>
        <tr>
          {['Picture', 'Name', 'Category', 'Price', 'Stock', 'State', ''].map((heading, index) => (
            <th key={heading || index} scope="col" className={th}>
              {heading || <span className="sr-only">Actions</span>}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {products.map((product) => (
          <tr key={product.id}>
            <Cell>
              <ProductImage
                src={product.images[0]?.url ?? null}
                alt={product.images[0]?.alt ?? product.name}
                sizes="56px"
                className="size-14"
              />
            </Cell>
            <Cell>
              <Link href={`/admin/products/${product.id}`} className={`${TAP_LINK} font-semibold`}>
                {product.name}
              </Link>
              <span className="block text-[0.9375rem] text-ink-soft">{product.sku}</span>
            </Cell>
            <Cell>{product.categoryName}</Cell>
            <Cell className="tabular-nums">
              {formatMinor(product.priceMinor, product.currency)}
            </Cell>
            <Cell className={product.stock === 0 ? 'font-semibold text-red' : 'tabular-nums'}>
              {product.stock}
            </Cell>
            <Cell>{product.archived ? 'Archived' : 'Active'}</Cell>
            <Cell>
              <div className="flex gap-2">
                <Button asChild size="small">
                  <Link href={`/admin/products/${product.id}`} className={TAP_LINK}>
                    Edit
                  </Link>
                </Button>
                {product.archived ? (
                  <RestoreProductButton product={product} onDone={onChanged} />
                ) : (
                  <RemoveProductButton product={product} onDone={onChanged} />
                )}
              </div>
            </Cell>
          </tr>
        ))}
      </tbody>
    </AdminTable>
  );
}
