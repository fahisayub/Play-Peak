import { AccountDataError } from '@/components/account-data-error';
import { Container } from '@/components/container';
import { EmptyState } from '@/components/empty-state';
import { requireUser } from '@/features/auth/server-session';
import { Pagination } from '@/features/catalogue/pagination';
import { OrderList } from '@/features/orders/order-list';
import type { OrderSummaryData } from '@/features/orders/order-types';
import {
  AccountDataUnavailableError,
  readSignedIn,
  type SignedInRead,
} from '@/lib/api/signed-in-read';
import { privatePageMetadata } from '@/lib/seo/page-metadata';

export const metadata = privatePageMetadata('Your orders');

/** A page number from the address; anything that is not a whole number from 1 up is page 1. */
const pageFrom = (value: string | undefined): number => {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 && page <= 10_000 ? page : 1;
};

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const page = pageFrom((await searchParams).page);
  await requireUser('/orders');
  let result: SignedInRead<OrderSummaryData[]> | null | undefined;
  try {
    result = await readSignedIn<OrderSummaryData[]>(`/api/v1/orders?page=${page}`, '/orders');
  } catch (error) {
    if (!(error instanceof AccountDataUnavailableError)) throw error;
  }
  return (
    <Container className="py-8 md:py-10">
      <h1 className="mb-6">Your orders</h1>
      {!result ? (
        <AccountDataError what="your orders" />
      ) : result.data.length === 0 ? (
        <EmptyState
          message="No orders yet."
          action={{ label: 'Browse games', href: '/products' }}
        />
      ) : (
        <>
          <OrderList orders={result.data} />
          <Pagination
            basePath="/orders"
            filters={{ page }}
            pageCount={result.meta?.pageCount ?? 1}
          />
        </>
      )}
    </Container>
  );
}
