import type { RequestHandler } from 'express';
import { sendData } from '../../platform/http/responses';
import type { AccountService } from './account.service';

export interface AccountController {
  close: RequestHandler;
}

export function createAccountController(service: AccountService): AccountController {
  return {
    close: async (req, res) =>
      sendData(
        res,
        await service.close({ id: req.user!.id, role: req.user!.role }, req.body.password),
      ),
  };
}
