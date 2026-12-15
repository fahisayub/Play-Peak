'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { signUpBody } from '@playpeak/shared';
import type { z } from 'zod';
import { FormField } from '@/components/form-field';
import { PasswordField } from '@/components/password-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AuthMessage } from './auth-message';
import { signUp } from './auth-requests';
import { safeNextPath } from './safe-next';

type Values = z.input<typeof signUpBody>;
const FIELDS = ['name', 'email', 'password'] as const;

export function SignUpForm({ next }: { next?: string }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(signUpBody),
    defaultValues: { name: '', email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setMessage(null);
    const result = await signUp(values);
    if (result.ok) {
      router.push(safeNextPath(next));
      router.refresh();
      return;
    }
    const known = FIELDS.filter((field) => result.fields?.[field]);
    known.forEach((field) => setError(field, { message: result.fields?.[field] }));
    // A repeated email is shown under the email field, other problems above the form.
    if (/already exists/i.test(result.message)) setError('email', { message: result.message });
    else if (!known.length) setMessage(result.message);
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <AuthMessage message={message} />
      <FormField label="Name" error={errors.name?.message}>
        {(control) => <Input {...control} autoComplete="name" {...register('name')} />}
      </FormField>
      <FormField label="Email" error={errors.email?.message}>
        {(control) => (
          <Input {...control} type="email" autoComplete="email" {...register('email')} />
        )}
      </FormField>
      <PasswordField
        autoComplete="new-password"
        hint="Use 8 or more characters."
        error={errors.password?.message}
        {...register('password')}
      />
      <Button type="submit" variant="primary" loading={isSubmitting} className="w-full">
        Create account
      </Button>
      <p>
        Already have an account? <Link href="/log-in">Log in</Link>
      </p>
    </form>
  );
}
