import { Router } from 'express';
import type { Database } from '../../platform/database';
import { healthController } from './health.controller';

export function healthRoutes(database: Database): Router {
  const router = Router();
  router.get('/health', healthController(database));
  return router;
}
