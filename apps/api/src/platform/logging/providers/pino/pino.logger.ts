import { pino, type Logger as PinoLogger } from 'pino';
import type { LogFields, Logger } from '../../logger.port';

/** Anything with these names is hidden before it is written (docs/SECURITY.md: no secrets or addresses in logs). */
const REDACTED_PATHS = [
  'password',
  'newPassword',
  'currentPassword',
  'token',
  'cookie',
  'authorization',
  'address',
  'phone',
  'email',
  '*.password',
  '*.cookie',
  '*.authorization',
  '*.address',
  '*.phone',
  '*.email',
  'req.headers.cookie',
  'req.headers.authorization',
];

function wrap(base: PinoLogger): Logger {
  return {
    debug: (message, fields) => base.debug(fields ?? {}, message),
    info: (message, fields) => base.info(fields ?? {}, message),
    warn: (message, fields) => base.warn(fields ?? {}, message),
    error: (message, fields) => base.error(fields ?? {}, message),
    child: (bindings: LogFields) => wrap(base.child(bindings)),
  };
}

export function createPinoLogger(options: {
  level: string;
  destination?: NodeJS.WritableStream;
}): Logger {
  const base = pino(
    { level: options.level, redact: { paths: REDACTED_PATHS, censor: '[hidden]' } },
    options.destination,
  );
  return wrap(base);
}
