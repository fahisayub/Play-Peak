import type { Metadata } from 'next';
import { Container } from '@/components/container';
import { SignUpForm } from '@/features/auth/sign-up-form';
import { redirectIfSignedIn } from '@/features/auth/server-session';

export const metadata: Metadata = {
  title: 'Create an account',
  robots: { index: false, follow: false },
};

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  await redirectIfSignedIn();
  const { next } = await searchParams;
  return (
    <Container className="max-w-[480px] py-12">
      <h1 className="mb-8">Create an account</h1>
      <SignUpForm next={next} />
    </Container>
  );
}
