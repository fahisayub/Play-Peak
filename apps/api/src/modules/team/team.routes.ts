import { addTeamMemberBody, teamChangesQuery, teamQuery, teamRoleBody } from '@playpeak/shared';
import { Router } from 'express';
import { z } from 'zod';
import { requirePermission } from '../../platform/auth/auth-middleware';
import { validate } from '../../platform/http/validate';
import type { TeamController } from './team.controller';

/** Identity ids belong to the sign-in library, so only their length is checked here. */
const personParams = z.object({ id: z.string().min(1).max(64) });

/** Relative to `/admin`; the admin router has already checked the person is staff (docs/API.md §9). */
export function teamAdminRoutes(controller: TeamController): Router {
  const router = Router();
  const allowed = requirePermission('team:manage');
  router.get('/team', allowed, validate({ query: teamQuery }), controller.list);
  router.post('/team', allowed, validate({ body: addTeamMemberBody }), controller.add);
  router.get('/team/changes', allowed, validate({ query: teamChangesQuery }), controller.changes);
  router.patch(
    '/team/:id',
    allowed,
    validate({ params: personParams, body: teamRoleBody }),
    controller.setRole,
  );
  router.delete('/team/:id', allowed, validate({ params: personParams }), controller.remove);
  return router;
}
