import type { RequestHandler } from 'express';
import { sendData } from '../../platform/http/responses';
import type { TeamService } from './team.service';

export interface TeamController {
  list: RequestHandler;
  add: RequestHandler;
  setRole: RequestHandler;
  remove: RequestHandler;
  changes: RequestHandler;
}

export function createTeamController(service: TeamService): TeamController {
  const assign = (role?: 'shopper'): RequestHandler => {
    return async (req, res) =>
      sendData(
        res,
        await service.assign({
          actorId: req.user!.id,
          via: 'screen',
          targetId: String(req.params.id),
          role: role ?? req.body.role,
        }),
      );
  };
  return {
    async list(req, res) {
      const { items, nextCursor } = await service.list(
        req.query as unknown as Parameters<TeamService['list']>[0],
      );
      sendData(res, items, { meta: { nextCursor } });
    },
    add: async (req, res) =>
      sendData(res, await service.add(req.user!.id, req.body), { status: 201 }),
    setRole: assign(),
    remove: assign('shopper'),
    changes: async (req, res) =>
      sendData(res, await service.changes((req.query as unknown as { limit: number }).limit)),
  };
}
