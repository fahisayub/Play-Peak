import { Writable } from 'node:stream';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ALLOWED_ORIGIN, testSettings } from '../test/test-settings';
import { createApp } from './app';
import { AppError } from './platform/http/app-error';
import { validate } from './platform/http/validate';
import { perMinute, rateLimiter } from './platform/rate-limit/rate-limit';
import { connectDatabase, type MongoDatabase } from './platform/database';
import type { Database } from './platform/database';
import { createMemoryReporter } from './platform/error-reporting/providers/memory/memory.reporter';

import { createMemoryLogger } from './platform/logging/providers/memory/memory.logger';
import { createPinoLogger } from './platform/logging/providers/pino/pino.logger';

const settings = testSettings();
let database: MongoDatabase;

beforeAll(async () => {
  database = await connectDatabase(settings.MONGODB_URI);
});
afterAll(() => database.close());

function build(options: { db?: Database; mount?: Parameters<typeof createApp>[0]['mount'] } = {}) {
  const reporter = createMemoryReporter();
  const logger = createMemoryLogger();
  const app = createApp({
    settings,
    logger,
    reporter,
    database: options.db ?? database,
    mount: options.mount,
  });
  return { app, reporter, logger };
}

describe('health', () => {
  it('says ok when the database answers', async () => {
    const res = await request(build().app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', database: 'ok' });
  });

  it('tells search engines the API is not a result', async () => {
    const { app } = build();
    expect((await request(app).get('/api/health')).headers['x-robots-tag']).toBe('noindex');
    expect((await request(app).get('/api/nope')).headers['x-robots-tag']).toBe('noindex');
  });

  it('answers 503 when the database cannot be reached, without detail', async () => {
    const down: Database = {
      isHealthy: async () => false,
      runInTransaction: async () => undefined as never,
      close: async () => {},
    };
    const res = await request(build({ db: down }).app).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: 'degraded', database: 'error' });
  });
});

describe('requests and errors', () => {
  it('gives every response a request id and keeps a safe one sent by the caller', async () => {
    const app = build().app;
    const generated = await request(app).get('/api/health');
    expect(generated.headers['x-request-id']).toMatch(/^[\w-]{8,64}$/);
    const kept = await request(app).get('/api/health').set('x-request-id', 'abc-12345678');
    expect(kept.headers['x-request-id']).toBe('abc-12345678');
    const replaced = await request(app)
      .get('/api/health')
      .set('x-request-id', 'bad id with spaces');
    expect(replaced.headers['x-request-id']).not.toBe('bad id with spaces');
  });

  it('answers an unknown route with the standard 404 shape', async () => {
    const res = await request(build().app).get('/api/v1/nope');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { code: 'NOT_FOUND', message: "We couldn't find that." } });
  });

  it('turns a thrown AppError into its status, code and fields', async () => {
    const { app } = build({
      mount: (api) =>
        api.get('/boom', () => {
          throw new AppError('OUT_OF_STOCK', 'Only 2 left.', { quantity: 'Choose 2 or fewer.' });
        }),
    });
    const res = await request(app).get('/api/v1/boom');
    expect(res.status).toBe(409);
    expect(res.body.error).toEqual({
      code: 'OUT_OF_STOCK',
      message: 'Only 2 left.',
      fields: { quantity: 'Choose 2 or fewer.' },
    });
  });

  it('hides internal detail, reports the error and logs the request id on a crash', async () => {
    const { app, reporter, logger } = build({
      mount: (api) =>
        api.get('/crash', () => {
          throw new Error('secret database detail');
        }),
    });
    const res = await request(app).get('/api/v1/crash');
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL');
    expect(JSON.stringify(res.body)).not.toContain('secret');
    expect(reporter.reports).toHaveLength(1);
    expect(reporter.reports[0]?.context.requestId).toBe(res.headers['x-request-id']);
    expect(logger.entries.some((e) => e.level === 'error')).toBe(true);
  });

  it("refuses bad JSON and oversized bodies as the sender's mistake", async () => {
    const { app } = build({
      mount: (api) => api.post('/echo', (req, res) => void res.json(req.body)),
    });
    const bad = await request(app)
      .post('/api/v1/echo')
      .set('Origin', ALLOWED_ORIGIN)
      .set('Content-Type', 'application/json')
      .send('{oops');
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('VALIDATION_ERROR');
    const huge = await request(app)
      .post('/api/v1/echo')
      .set('Origin', ALLOWED_ORIGIN)
      .send({ text: 'x'.repeat(120 * 1024) });
    expect(huge.status).toBe(400);
    expect(huge.body.error.message).toBe('That request is too large.');
  });
});

describe('validation', () => {
  const schema = z.object({ qty: z.number().int().min(1, 'Choose at least 1.') });
  const mount = (api: Parameters<NonNullable<Parameters<typeof createApp>[0]['mount']>>[0]) =>
    api.post('/qty', validate({ body: schema }), (req, res) => void res.json({ got: req.body }));

  it('drops unknown fields so a role or a price never reaches a service', async () => {
    const res = await request(build({ mount }).app)
      .post('/api/v1/qty')
      .set('Origin', ALLOWED_ORIGIN)
      .send({ qty: 2, role: 'admin', priceMinor: 1 });
    expect(res.status).toBe(200);
    expect(res.body.got).toEqual({ qty: 2 });
  });

  it('answers 400 with the message under the right field', async () => {
    const res = await request(build({ mount }).app)
      .post('/api/v1/qty')
      .set('Origin', ALLOWED_ORIGIN)
      .send({ qty: 0 });
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({
      code: 'VALIDATION_ERROR',
      message: 'Check the highlighted fields.',
      fields: { qty: 'Choose at least 1.' },
    });
  });
});

describe('changes must come from our own site', () => {
  const mount = (api: Parameters<NonNullable<Parameters<typeof createApp>[0]['mount']>>[0]) => {
    api.post('/change', (_req, res) => void res.json({ ok: true }));
    api.post('/payments/webhooks/fake', (_req, res) => void res.json({ ok: true }));
  };

  it('refuses a change with no Origin or the wrong one', async () => {
    const app = build({ mount }).app;
    expect((await request(app).post('/api/v1/change').send({})).status).toBe(403);
    expect(
      (await request(app).post('/api/v1/change').set('Origin', 'https://evil.example').send({}))
        .status,
    ).toBe(403);
  });

  it('refuses a body that is not JSON, and lets a normal change through', async () => {
    const app = build({ mount }).app;
    const text = await request(app)
      .post('/api/v1/change')
      .set('Origin', ALLOWED_ORIGIN)
      .set('Content-Type', 'text/plain')
      .send('hello');
    expect(text.status).toBe(400);
    expect(
      (await request(app).post('/api/v1/change').set('Origin', ALLOWED_ORIGIN).send({ a: 1 }))
        .status,
    ).toBe(200);
  });

  it('exempts provider webhooks, which are checked by signature instead', async () => {
    const res = await request(build({ mount }).app).post('/api/v1/payments/webhooks/fake').send({});
    expect(res.status).toBe(200);
  });

  it('sets security headers and does not announce Express', async () => {
    const res = await request(build().app).get('/api/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('rate limits', () => {
  const limited = (internalKey?: string) =>
    build({
      mount: (api) =>
        api.get(
          '/limited',
          rateLimiter({ ...perMinute(2), internalKey }),
          (_req, res) => void res.json({ ok: true }),
        ),
    }).app;

  it('answers 429 with a plain message and Retry-After after the limit', async () => {
    const app = limited();
    await request(app).get('/api/v1/limited');
    await request(app).get('/api/v1/limited');
    const third = await request(app).get('/api/v1/limited');
    expect(third.status).toBe(429);
    expect(third.body.error.code).toBe('RATE_LIMITED');
    expect(Number(third.headers['retry-after'])).toBeGreaterThan(0);
  });

  it("does not count the web server's own reads, which carry the internal key", async () => {
    const app = limited('right-key-123456789');
    for (let i = 0; i < 5; i++) {
      const res = await request(app)
        .get('/api/v1/limited')
        .set('x-internal-key', 'right-key-123456789');
      expect(res.status).toBe(200);
    }
    for (let i = 0; i < 2; i++)
      await request(app).get('/api/v1/limited').set('x-internal-key', 'wrong-key');
    expect(
      (await request(app).get('/api/v1/limited').set('x-internal-key', 'wrong-key')).status,
    ).toBe(429);
  });
});

describe('logging', () => {
  it('writes one line per request with no query, header or body, and hides secrets in fields', async () => {
    const lines: string[] = [];
    const destination = new Writable({
      write(chunk, _enc, done) {
        lines.push(String(chunk));
        done();
      },
    });
    const logger = createPinoLogger({ level: 'info', destination });
    const app = createApp({ settings, logger, reporter: createMemoryReporter(), database });
    await request(app).get('/api/health?email=sam@example.com').set('Cookie', 'session=abc');
    logger.info('check', {
      password: 'hunter2',
      user: { email: 'sam@example.com', phone: '+919876543210' },
    });
    const text = lines.join('');
    expect(text).toContain('"path":"/api/health"');
    expect(text).not.toContain('sam@example.com');
    expect(text).not.toContain('hunter2');
    expect(text).not.toContain('session=abc');
    expect(text).not.toContain('9876543210');
  });
});
