import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './config/env.ts';
import { errorHandler, notFoundApiHandler } from './middleware/errorHandler.ts';
import { sanitizeRequestBody } from './middleware/validate.ts';
import { apiRouter } from './routes/index.ts';

export interface CreateAppOptions {
  ensureDatabaseReady: () => Promise<unknown>;
}

export async function createApp(options: CreateAppOptions): Promise<express.Express> {
  const app = express();
  const rootDir = process.cwd();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    }),
  );

  const allowedOrigins = env.corsOrigin
    ? env.corsOrigin
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean)
    : [];

  app.use(
    cors({
      origin: allowedOrigins.length > 0 ? allowedOrigins : true,
      credentials: true,
    }),
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use(sanitizeRequestBody);

  app.get('/api/health/live', (_req, res) => {
    res.status(200).json({ ok: true, status: 'live' });
  });

  const apiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many requests. Please slow down and try again shortly.' },
  });

  app.use('/api', async (_req, _res, next) => {
    try {
      await options.ensureDatabaseReady();
      next();
    } catch (err) {
      next(err);
    }
  });

  app.use('/api', apiRateLimiter, apiRouter);
  app.use('/api', notFoundApiHandler);

  if (!env.isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'custom',
    });

    // When HMR/WS is disabled, prevent Vite's @vite/client from opening a failing WebSocket
    // while keeping CSS updates, ErrorOverlay, and query transforms intact.
    app.get('/@vite/client', async (req, res, next) => {
      try {
        const result = await vite.transformRequest(req.originalUrl || '/@vite/client');
        if (!result) return next();
        const patched = result.code.replace(
          /createWebSocketModuleRunnerTransport\(\{[\s\S]*?pingInterval:\s*hmrTimeout\s*\}\)/g,
          '({ async connect() {}, async disconnect() {}, send() {} })',
        );
        res
          .status(200)
          .set({
            'Content-Type': 'application/javascript; charset=utf-8',
            'Cache-Control': 'no-cache',
          })
          .end(patched);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);

    app.use(async (req, res, next) => {
      if ((req.method !== 'GET' && req.method !== 'HEAD') || path.extname(req.path)) {
        return next();
      }
      try {
        const rawHtml = fs.readFileSync(path.resolve(rootDir, 'index.html'), 'utf-8');
        const html = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(rootDir, 'dist');
    const distIndexPath = path.join(distDir, 'index.html');
    const distHtml = fs.existsSync(distIndexPath)
      ? fs.readFileSync(distIndexPath, 'utf-8')
      : '<!doctype html><html><body><h1>Build missing. Run npm run build first.</h1></body></html>';

    app.use(express.static(distDir, { index: false, maxAge: '1h' }));
    app.use((req, res, next) => {
      if ((req.method !== 'GET' && req.method !== 'HEAD') || path.extname(req.path)) {
        return next();
      }
      res.status(200).set({ 'Content-Type': 'text/html' }).end(distHtml);
    });
  }

  app.use(errorHandler);
  return app;
}
