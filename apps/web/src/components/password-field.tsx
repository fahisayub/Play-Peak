'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { FormField } from '@/components/form-field';
import { Input } from '@/components/ui/input';

interface PasswordFieldProps extends Omit<ComponentProps<'input'>, 'type'> {
  label?: string;
  error?: string;
  hint?: string;
}

/** Password with a show/hide control (docs/SCREENS.md sign up). The control is at least 44px. */
export function PasswordField({ label = 'Password', error, hint, ...props }: PasswordFieldProps) {
  const [shown, setShown] = useState(false);
  return (
    <FormField label={label} error={error} hint={hint}>
      {(control) => (
        <div className="relative">
          <Input {...control} {...props} type={shown ? 'text' : 'password'} className="pr-14" />
          <button
            type="button"
            onClick={() => setShown((value) => !value)}
            aria-label={shown ? 'Hide password' : 'Show password'}
            aria-pressed={shown}
            className="absolute right-0 top-0 grid size-[52px] place-items-center rounded-field text-ink-soft hover:text-ink"
          >
            {shown ? (
              <EyeOff className="size-5" aria-hidden="true" />
            ) : (
              <Eye className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>
      )}
    </FormField>
  );
}
