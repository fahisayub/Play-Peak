import { z } from 'zod';
import { PASSWORD_MAX, PASSWORD_MIN, TEXT_LIMITS } from '../limits';
import { email, text } from './common';

const newPassword = z
  .string({ error: 'Enter a password.' })
  .min(PASSWORD_MIN, `Use ${PASSWORD_MIN} or more characters.`)
  .max(PASSWORD_MAX, `Use up to ${PASSWORD_MAX} characters.`);

/** Any `role` the browser sends is dropped, because unknown fields are removed (AUTH-1). */
export const signUpBody = z.object({
  name: text(TEXT_LIMITS.userName, { label: 'Your name' }),
  email,
  password: newPassword,
});

export const signInBody = z.object({
  email,
  password: z
    .string({ error: 'Enter your password.' })
    .min(1, 'Enter your password.')
    .max(PASSWORD_MAX),
});

export const updateNameBody = z.object({
  name: text(TEXT_LIMITS.userName, { label: 'Your name' }),
});

export const changePasswordBody = z.object({
  currentPassword: z.string().min(1, 'Enter your current password.').max(PASSWORD_MAX),
  newPassword,
  revokeOtherSessions: z.boolean().default(true),
});

export const closeAccountBody = z.object({
  password: z.string().min(1, 'Enter your password.').max(PASSWORD_MAX),
});

export type SignUpBody = z.infer<typeof signUpBody>;
export type SignInBody = z.infer<typeof signInBody>;
export type ChangePasswordBody = z.infer<typeof changePasswordBody>;
