import type { ReactNode } from 'react';
import { Container } from '@/components/container';
import { isPlaceholder } from './business-details';

/** Plain heading and text for the About and information pages (docs/SCREENS.md section 5). */
export function InfoPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Container className="max-w-[760px] py-10 md:py-14">
      <h1 className="mb-6">{title}</h1>
      <div className="flex flex-col gap-4 [&_li]:max-w-[32rem] [&_p]:max-w-[32rem] [&_h2]:mt-6 [&_h2]:text-[1.375rem] [&_li]:ml-5 [&_li]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-2">
        {children}
      </div>
    </Container>
  );
}

/** A detail the owner has not supplied yet is marked, so it cannot be mistaken for real wording. */
export function Detail({ value }: { value: string }) {
  if (!isPlaceholder(value)) return <>{value}</>;
  return <mark className="rounded bg-yellow-tint px-1 text-ink">{value}</mark>;
}
