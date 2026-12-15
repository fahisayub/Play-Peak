import { AccountDataError } from '@/components/account-data-error';
import { Container } from '@/components/container';
import { AddressManager } from '@/features/addresses/address-manager';
import type { AddressData } from '@/features/addresses/address-types';
import { requireUser } from '@/features/auth/server-session';
import { AccountDataUnavailableError, readSignedIn } from '@/lib/api/signed-in-read';
import { privatePageMetadata } from '@/lib/seo/page-metadata';

export const metadata = privatePageMetadata('Your addresses');

export default async function AddressesPage() {
  await requireUser('/addresses');
  let addresses: AddressData[] | undefined;
  try {
    addresses = (await readSignedIn<AddressData[]>('/api/v1/addresses', '/addresses'))?.data;
  } catch (error) {
    if (!(error instanceof AccountDataUnavailableError)) throw error;
  }
  return (
    <Container className="py-8 md:py-10">
      <h1 className="mb-6">Your addresses</h1>
      {addresses ? (
        <AddressManager initial={addresses} />
      ) : (
        <AccountDataError what="your addresses" />
      )}
    </Container>
  );
}
