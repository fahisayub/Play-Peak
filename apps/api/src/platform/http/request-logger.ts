import type { RequestHandler } from 'express';
import type { Logger } from '../logging/logger.port';

/** One line per request: method, path without the query, status and time. No headers, bodies or addresses. */
export function requestLogger(logger: Logger): RequestHandler {
  return (req, res, next) => {
    const started = process.hrtime.bigint();
    res.on('finish', () => {
      const ms = Number((process.hrtime.bigint() - started) / 1_000_000n);
      logger.info('request', {
        requestId: req.id,
        method: req.method,
        path: req.originalUrl.split('?')[0],
        status: res.statusCode,
        ms,
      });
    });
    next();
  };
}
