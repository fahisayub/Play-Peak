import type { RequestHandler } from 'express';
import { pageMeta, sendData } from '../../platform/http/responses';
import type { ReviewAdminService } from './review.admin.service';
import type { ReviewService } from './review.service';

export interface ReviewController {
  listPublished: RequestHandler;
  mine: RequestHandler;
  save: RequestHandler;
  remove: RequestHandler;
}

export interface ReviewAdminController {
  list: RequestHandler;
  moderate: RequestHandler;
}

export function createReviewController(service: ReviewService): ReviewController {
  return {
    async listPublished(req, res) {
      const { page, pageSize } = req.query as unknown as { page: number; pageSize: number };
      const { items, total } = await service.listPublished(String(req.params.slug), {
        page,
        pageSize,
      });
      sendData(res, items, { meta: pageMeta(total, page, pageSize) });
    },
    mine: async (req, res) =>
      sendData(res, await service.mine(req.user!.id, String(req.params.productId))),
    save: async (req, res) =>
      sendData(res, await service.save(req.user!.id, String(req.params.productId), req.body)),
    remove: async (req, res) =>
      sendData(res, await service.remove(req.user!.id, String(req.params.productId))),
  };
}

export function createReviewAdminController(service: ReviewAdminService): ReviewAdminController {
  return {
    async list(req, res) {
      const { items, nextCursor } = await service.list(
        req.query as unknown as Parameters<ReviewAdminService['list']>[0],
      );
      sendData(res, items, { meta: { nextCursor } });
    },
    moderate: async (req, res) =>
      sendData(res, await service.moderate(req.user!.id, String(req.params.id), req.body)),
  };
}
