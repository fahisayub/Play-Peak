import type { RequestHandler } from 'express';
import type { Database } from '../../platform/database';
import { checkHealth } from './health.service';

export function healthController(database: Database): RequestHandler {
  return async (_req, res, next) => {
    try {
      const report = await checkHealth(database);
      res.status(report.status === 'ok' ? 200 : 503).json(report);
    } catch (error) {
      next(error);
    }
  };
}
