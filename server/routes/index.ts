import { Router } from 'express';
import mongoose from 'mongoose';
import { getDatabaseMode } from '../config/database.ts';
import { adminRouter } from './admin.routes.ts';
import { publicRouter } from './public.routes.ts';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  const readyState = mongoose.connection.readyState;
  res.status(readyState === 1 ? 200 : 503).json({
    ok: readyState === 1,
    database: readyState === 1 ? 'mongodb-connected' : 'disconnected',
    mode: getDatabaseMode(),
    dbName: mongoose.connection.name || null,
    timestamp: new Date().toISOString(),
  });
});

apiRouter.use('/admin', adminRouter);
apiRouter.use('/', publicRouter);
