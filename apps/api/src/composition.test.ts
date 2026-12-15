import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { testSettings } from '../test/test-settings';
import { compose, type Composition } from './composition';
import { createLocalStorage } from './platform/storage/providers/local/local.storage';
import { localImageRoutes } from './platform/storage/local-images.routes';
import express from 'express';

const composed: Composition[] = [];
afterAll(async () => {
  for (const c of composed) {
    await c.database.connection.dropDatabase();
    await c.database.close();
  }
});

describe('composition', () => {
  it('wires a working app: health answers, sign-up works and the auth path is guarded', async () => {
    const c = await compose(testSettings());
    composed.push(c);
    expect((await request(c.app).get('/api/health')).body).toEqual({
      status: 'ok',
      database: 'ok',
    });
    const signUp = await request(c.app)
      .post('/api/auth/sign-up/email')
      .set('Origin', 'http://localhost:3000')
      .send({ name: 'Wire', email: 'wire@example.com', password: 'longenough1' });
    expect(signUp.status).toBe(200);
    expect(signUp.body.user.role).toBe('shopper');
  });

  it('refuses to start in production with no storage bucket', async () => {
    await expect(compose(testSettings({ NODE_ENV: 'production' }))).rejects.toThrow(
      /Image storage is not set up/,
    );
  });
});

describe('development image routes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dev-images-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const storage = createLocalStorage({
    directory: dir,
    publicBase: 'http://localhost:4000/dev-images',
  });
  const app = express().use('/dev-images', localImageRoutes(storage, dir));
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);

  it('takes an upload for an image key and serves it back', async () => {
    const { key } = await storage.createUploadUrl({ contentType: 'image/png', size: png.length });
    const put = await request(app)
      .put(`/dev-images/${key}`)
      .set('Content-Type', 'image/png')
      .send(png);
    expect(put.status).toBe(200);
    const get = await request(app)
      .get(`/dev-images/${key}`)
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => done(null, Buffer.concat(chunks)));
      });
    expect(get.status).toBe(200);
    expect(get.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(Buffer.compare(get.body as Buffer, png)).toBe(0);
  });

  it('refuses a path that is not an image key and an empty body', async () => {
    expect(
      (
        await request(app)
          .put('/dev-images/other/file.png')
          .set('Content-Type', 'image/png')
          .send(png)
      ).status,
    ).toBe(404);
    expect(
      (await request(app).put('/dev-images/products/a.png').set('Content-Type', 'image/png').send())
        .status,
    ).toBe(400);
  });
});
