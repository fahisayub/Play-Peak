import express, { Router } from 'express';
import { UPLOAD } from '@playpeak/shared';
import { AppError } from '../http/app-error';
import { isImageKey } from './image-keys';
import type { ImageStorage } from './storage.port';

/**
 * Development only: serves the pictures kept on disk and accepts the PUT that a real bucket would
 * accept through its upload address. Mounted only when `chooseStorage` picked the local disk.
 */
export function localImageRoutes(storage: ImageStorage, directory: string): Router {
  const router = Router();
  // The web app is on another port, and helmet's default would stop its pages showing these pictures.
  router.use((_req, res, next) => {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    next();
  });
  router.use(express.static(directory, { fallthrough: true, index: false, maxAge: '1h' }));
  router.put(
    /^\/(products\/[\w-]+\.(?:jpg|png|webp))$/,
    express.raw({ type: [...UPLOAD.contentTypes], limit: UPLOAD.maxBytes }),
    async (req, res, next) => {
      try {
        const key = String((req.params as Record<string, string>)[0]);
        const type = req.header('content-type') ?? '';
        if (!isImageKey(key) || !Buffer.isBuffer(req.body) || !req.body.length) {
          throw new AppError('VALIDATION_ERROR', 'Send the picture as the request body.');
        }
        await storage.put(key, req.body, type);
        res.status(200).end();
      } catch (error) {
        next(error);
      }
    },
  );
  return router;
}
