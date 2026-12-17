import type { CreateAddressBody, LocateAddressBody } from '@playpeak/shared';
import type { RequestHandler } from 'express';
import { sendData } from '../../platform/http/responses';
import type { AddressService } from './address.service';

export interface AddressController {
  list: RequestHandler;
  create: RequestHandler;
  update: RequestHandler;
  remove: RequestHandler;
  locate: RequestHandler;
}

export function createAddressController(service: AddressService): AddressController {
  const user = (req: Parameters<RequestHandler>[0]) => String(req.user?.id);
  return {
    async list(req, res, next) {
      try {
        sendData(res, await service.list(user(req)));
      } catch (error) {
        next(error);
      }
    },
    async create(req, res, next) {
      try {
        sendData(res, await service.create(user(req), req.body as CreateAddressBody), {
          status: 201,
        });
      } catch (error) {
        next(error);
      }
    },
    async update(req, res, next) {
      try {
        sendData(res, await service.update(user(req), String(req.params.id), req.body));
      } catch (error) {
        next(error);
      }
    },
    async locate(req, res, next) {
      try {
        sendData(res, await service.locate(req.body as LocateAddressBody));
      } catch (error) {
        next(error);
      }
    },
    async remove(req, res, next) {
      try {
        await service.remove(user(req), String(req.params.id));
        sendData(res, { outcome: 'deleted' });
      } catch (error) {
        next(error);
      }
    },
  };
}
