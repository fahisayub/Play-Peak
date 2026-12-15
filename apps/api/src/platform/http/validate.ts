import type { RequestHandler } from 'express';
import type { z } from 'zod';
import { AppError } from './app-error';

interface Schemas {
  params?: z.ZodType;
  query?: z.ZodType;
  body?: z.ZodType;
}

const VALIDATION_MESSAGE = 'Check the highlighted fields.';

/** Parses params, query and body with shared schemas. Unknown body fields are dropped. */
export function validate(schemas: Schemas): RequestHandler {
  return (req, _res, next) => {
    const fields: Record<string, string> = {};
    for (const part of ['params', 'query', 'body'] as const) {
      const schema = schemas[part];
      if (!schema) continue;
      const result = schema.safeParse(req[part]);
      if (result.success) {
        Object.defineProperty(req, part, {
          value: result.data,
          writable: true,
          configurable: true,
        });
        continue;
      }
      for (const issue of result.error.issues) {
        const key = issue.path.length ? issue.path.join('.') : part;
        fields[key] ??= issue.message;
      }
    }
    if (Object.keys(fields).length)
      return next(new AppError('VALIDATION_ERROR', VALIDATION_MESSAGE, fields));
    next();
  };
}
