import type { Metadata } from 'next';
import { Container } from '@/components/container';
import { LogInForm } from '@/features/auth/log-in-form';
import { redirectIfSignedIn } from '@/features/auth/server-session';

export const metadata: Metadata = { title: 'Log in', robots: { index: false, follow: false } };

export default async function LogInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  await redirectIfSignedIn();
  const { next } = await searchParams;
  return (
    <Container className="max-w-[480px] py-12">
      <h1 className="mb-8">Log in</h1>
      <LogInForm next={next} />
    </Container>
  );
}
