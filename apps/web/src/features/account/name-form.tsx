'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { updateNameBody } from '@playpeak/shared';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { updateName } from '@/features/auth/auth-requests';

/** The name shown on reviews (first word) and in the header. The email cannot be changed here. */
export function NameForm({ name, email }: { name: string; email: string }) {
  const router = useRouter();
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const checked = updateNameBody.safeParse({ name: value });
    if (!checked.success) return setError(checked.error.issues[0]?.message);
    setBusy(true);
    const result = await updateName(checked.data.name);
    setBusy(false);
    if (!result.ok) return setError(result.message);
    setError(undefined);
    toast('Name saved.');
    router.refresh();
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <FormField label="Your name" {...(error ? { error } : {})}>
        {(c) => (
          <Input
            {...c}
            autoComplete="name"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        )}
      </FormField>
      <p>
        <span className="font-semibold">Email:</span> {email}
      </p>
      <div>
        <Button type="submit" variant="primary" loading={busy}>
          Save name
        </Button>
      </div>
    </form>
  );
}
