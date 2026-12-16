import type { RequestHandler } from 'express';
import { pageMeta, sendData } from '../../platform/http/responses';
import type { ProductAdminService } from './product.admin.service';

export interface ProductAdminController {
  list: RequestHandler;
  get: RequestHandler;
  create: RequestHandler;
  update: RequestHandler;
  remove: RequestHandler;
  restore: RequestHandler;
  uploadUrl: RequestHandler;
}

const adminId = (req: Parameters<RequestHandler>[0]): string => req.user!.id;
const idOf = (req: Parameters<RequestHandler>[0]): string => String(req.params.id);

export function createProductAdminController(service: ProductAdminService): ProductAdminController {
  return {
    async list(req, res) {
      const query = req.query as unknown as Parameters<ProductAdminService['list']>[0];
      const { items, total } = await service.list(query);
      sendData(res, items, { meta: pageMeta(total, query.page, query.pageSize) });
    },
    get: async (req, res) => sendData(res, await service.get(idOf(req))),
    create: async (req, res) =>
      sendData(res, await service.create(adminId(req), req.body), { status: 201 }),
    update: async (req, res) =>
      sendData(res, await service.update(adminId(req), idOf(req), req.body)),
    remove: async (req, res) => sendData(res, await service.remove(adminId(req), idOf(req))),
    restore: async (req, res) => sendData(res, await service.restore(adminId(req), idOf(req))),
    uploadUrl: async (req, res) => sendData(res, await service.uploadUrl(req.body)),
  };
}
