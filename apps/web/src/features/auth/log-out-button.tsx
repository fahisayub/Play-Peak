'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button, type ButtonProps } from '@/components/ui/button';
import { signOut } from './auth-requests';

export function LogOutButton({
  variant = 'ghost',
  className,
}: Pick<ButtonProps, 'variant' | 'className'>) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const onClick = async () => {
    setBusy(true);
    const result = await signOut();
    setBusy(false);
    if (!result.ok) return void toast.error(result.message);
    router.push('/');
    router.refresh();
  };
  return (
    <Button
      type="button"
      variant={variant}
      size="small"
      loading={busy}
      onClick={onClick}
      className={className}
    >
      Log out
    </Button>
  );
}
