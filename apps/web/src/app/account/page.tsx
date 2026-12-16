import { Container } from '@/components/container';
import { CloseAccount } from '@/features/account/close-account';
import { NameForm } from '@/features/account/name-form';
import { PasswordForm } from '@/features/account/password-form';
import { requireUser } from '@/features/auth/server-session';
import { privatePageMetadata } from '@/lib/seo/page-metadata';

export const metadata = privatePageMetadata('Your account');

export default async function AccountPage() {
  const user = await requireUser('/account');
  return (
    <Container className="max-w-[640px] py-8 md:py-10">
      <h1 className="mb-8">Your account</h1>
      <div className="flex flex-col gap-10">
        <section aria-labelledby="name-heading" className="flex flex-col gap-4">
          <h2 id="name-heading">Your details</h2>
          <NameForm name={user.name} email={user.email} />
        </section>
        <section aria-labelledby="password-heading" className="flex flex-col gap-4">
          <h2 id="password-heading">Change password</h2>
          <PasswordForm />
        </section>
        <section aria-labelledby="close-heading" className="flex flex-col gap-4">
          <h2 id="close-heading">Close account</h2>
          <p>
            Closing removes your reviews, cart and saved addresses. Your past orders stay in the
            shop&apos;s records without your name.
          </p>
          <div>
            <CloseAccount />
          </div>
        </section>
      </div>
    </Container>
  );
}
