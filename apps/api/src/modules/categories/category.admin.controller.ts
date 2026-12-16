import type { RequestHandler } from 'express';
import { sendData } from '../../platform/http/responses';
import type { CategoryAdminService } from './category.admin.service';

export interface CategoryAdminController {
  list: RequestHandler;
  create: RequestHandler;
  update: RequestHandler;
  remove: RequestHandler;
}

export function createCategoryAdminController(
  service: CategoryAdminService,
): CategoryAdminController {
  return {
    list: async (_req, res) => sendData(res, await service.list()),
    create: async (req, res) => sendData(res, await service.create(req.body), { status: 201 }),
    update: async (req, res) =>
      sendData(res, await service.update(String(req.params.id), req.body)),
    remove: async (req, res) => sendData(res, await service.remove(String(req.params.id))),
  };
}
