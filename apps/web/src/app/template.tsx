import type { ReactNode } from 'react';

/** A new page rises 14px and fades in over 320ms. The header and footer stay still (docs/DESIGN.md section 7). */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="animate-page-in">{children}</div>;
}
