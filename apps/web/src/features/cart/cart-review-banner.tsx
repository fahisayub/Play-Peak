import { Button } from '@/components/ui/button';

interface CartReviewBannerProps {
  busy: boolean;
  onAccept: () => void;
}

/** Shown when a price or the stock changed since the shopper added a game. Checkout stays off until it is accepted. */
export function CartReviewBanner({ busy, onAccept }: CartReviewBannerProps) {
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-4 rounded-card border-[1.5px] border-ink bg-yellow-tint p-4"
    >
      <p className="min-w-[220px] flex-1 font-semibold">
        Something in your cart changed since you added it. Check the games below, then accept the
        changes to check out.
      </p>
      <Button type="button" variant="primary" loading={busy} onClick={onAccept}>
        Accept changes
      </Button>
    </div>
  );
}
