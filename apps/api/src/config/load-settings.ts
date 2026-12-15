import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { z } from 'zod';
import { apiSettingsSchema, type ApiSettings } from './settings';

/** Thrown at start-up with the name of every setting that is missing or wrong. */
export class SettingsError extends Error {
  constructor(public readonly problems: string[]) {
    super(
      `Fix these settings in .env (see .env.example):\n${problems.map((p) => `  - ${p}`).join('\n')}`,
    );
    this.name = 'SettingsError';
  }
}

const MAX_LEVELS_UP = 6;

/** The nearest `.env` above this file: the repository root, whether running from `src` or from `dist`. */
function findEnvFile(): string | undefined {
  let folder = dirname(fileURLToPath(import.meta.url));
  for (let level = 0; level < MAX_LEVELS_UP; level++) {
    const candidate = resolve(folder, '.env');
    if (existsSync(candidate)) return candidate;
    folder = dirname(folder);
  }
  return undefined;
}

/** In development all settings live in one `.env` at the repository root. Production uses the host's settings. */
export function loadRootEnvFile(): void {
  if (process.env.NODE_ENV === 'production') return;
  const file = findEnvFile();
  if (file) process.loadEnvFile(file);
}

export function parseSettings<T extends z.ZodType>(schema: T, env: NodeJS.ProcessEnv): z.infer<T> {
  const result = schema.safeParse(env);
  if (result.success) return result.data;
  throw new SettingsError(
    result.error.issues.map((issue) => `${issue.path.join('.') || 'settings'}: ${issue.message}`),
  );
}

export function loadSettings(env: NodeJS.ProcessEnv = process.env): ApiSettings {
  return parseSettings(apiSettingsSchema, env);
}
