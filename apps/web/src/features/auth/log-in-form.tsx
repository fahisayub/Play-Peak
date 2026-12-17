'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { signInBody } from '@playpeak/shared';
import type { z } from 'zod';
import { FormField } from '@/components/form-field';
import { PasswordField } from '@/components/password-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AuthMessage } from './auth-message';
import { signIn } from './auth-requests';
import { safeNextPath } from './safe-next';

type Values = z.input<typeof signInBody>;

export function LogInForm({ next }: { next?: string }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(signInBody),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setMessage(null);
    const result = await signIn(values);
    if (result.ok) {
      router.push(safeNextPath(next));
      router.refresh();
      return;
    }
    // Keep the email, clear the password, and say one general thing (AUTH-2).
    resetField('password');
    setMessage(result.message);
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <AuthMessage message={message} />
      <FormField label="Email" error={errors.email?.message}>
        {(control) => (
          <Input {...control} type="email" autoComplete="email" {...register('email')} />
        )}
      </FormField>
      <PasswordField
        autoComplete="current-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <Button type="submit" variant="primary" loading={isSubmitting} className="w-full">
        Log in
      </Button>
      <p className="text-[0.9375rem] text-ink-soft">
        Forgot your password? <Link href="/contact">Contact us</Link> and we will help.
      </p>
      <p>
        New here? <Link href="/sign-up">Create an account</Link>
      </p>
    </form>
  );
}
