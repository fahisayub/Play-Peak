import type { ErrorRequestHandler, RequestHandler } from 'express';
import type { ApiErrorBody } from '@playpeak/shared';
import type { ErrorReporter } from '../error-reporting/error-reporter.port';
import type { Logger } from '../logging/logger.port';
import { AppError } from './app-error';

interface Deps {
  logger: Logger;
  reporter: ErrorReporter;
}

const HIDDEN_MESSAGE = 'Something went wrong. Please try again.';

/** Errors from the body parser are the sender's mistake, not ours. */
function bodyParserError(error: unknown): AppError | null {
  const type = (error as { type?: string } | null)?.type;
  if (type === 'entity.too.large')
    return new AppError('VALIDATION_ERROR', 'That request is too large.');
  if (type === 'entity.parse.failed')
    return new AppError('VALIDATION_ERROR', "That request wasn't valid JSON.");
  return null;
}

export function notFoundHandler(): RequestHandler {
  return (_req, _res, next) => next(new AppError('NOT_FOUND', "We couldn't find that."));
}

/** One place that turns every error into `{ error: { code, message, fields? } }` and hides internals. */
export function errorHandler({ logger, reporter }: Deps): ErrorRequestHandler {
  // Express only treats a function with four parameters as an error handler.
  // eslint-disable-next-line max-params
  return (error, req, res, _next) => {
    const known = error instanceof AppError ? error : bodyParserError(error);
    if (known) {
      const body: ApiErrorBody = {
        error: {
          code: known.code,
          message: known.message,
          ...(known.fields ? { fields: known.fields } : {}),
        },
      };
      res.status(known.status).json(body);
      return;
    }
    logger.error('Unhandled error', {
      requestId: req.id,
      err: error instanceof Error ? error.message : String(error),
    });
    reporter.report(error, { requestId: req.id, method: req.method });
    const body: ApiErrorBody = { error: { code: 'INTERNAL', message: HIDDEN_MESSAGE } };
    res.status(500).json(body);
  };
}
