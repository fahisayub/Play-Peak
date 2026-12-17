import type { RequestHandler } from 'express';
import { sendData } from '../../platform/http/responses';
import type { SummaryService } from './summary.service';

export interface SummaryController {
  show: RequestHandler;
}

export interface SummaryAdminController {
  list: RequestHandler;
  setHidden: RequestHandler;
  regenerate: RequestHandler;
}

export const createSummaryController = (service: SummaryService): SummaryController => ({
  show: async (req, res) => sendData(res, await service.forSlug(String(req.params.slug))),
});

export const createSummaryAdminController = (service: SummaryService): SummaryAdminController => ({
  list: async (_req, res) => sendData(res, await service.listForAdmin()),
  setHidden: async (req, res) =>
    sendData(
      res,
      await service.setHidden(req.user!.id, String(req.params.productId), req.body.hidden),
    ),
  regenerate: async (req, res) =>
    sendData(res, await service.regenerate(String(req.params.productId))),
});
