import Link from 'next/link';
import { Button } from '@/components/ui/button';

interface EmptyStateProps {
  message: string;
  action?: { label: string; href: string };
}

/** One sentence and one action (docs/SCREENS.md section 4, Empty). */
export function EmptyState({ message, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-start gap-5 py-12">
      <p className="text-xl">{message}</p>
      {action ? (
        <Button asChild variant="secondary">
          <Link href={action.href}>{action.label}</Link>
        </Button>
      ) : null}
    </div>
  );
}
