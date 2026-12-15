import { statusForCode, type ErrorCode } from '@playpeak/shared';

/** The one error services throw. The error handler turns it into the response body. */
export class AppError extends Error {
  readonly status: number;

  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = 'AppError';
    this.status = statusForCode(code);
  }
}
