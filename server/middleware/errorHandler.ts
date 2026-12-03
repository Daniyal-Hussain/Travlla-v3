import type { NextFunction, Request, Response } from 'express';

interface HttpLikeError extends Error {
  status?: number;
  statusCode?: number;
  code?: number;
}

export function notFoundApiHandler(req: Request, res: Response) {
  res.status(404).json({ error: `API route not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(err: HttpLikeError, _req: Request, res: Response, _next: NextFunction) {
  if (err.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid identifier format' });
  }
  if (err.name === 'ValidationError') {
    return res.status(400).json({ error: err.message || 'Validation failed' });
  }
  if (err.code === 11000) {
    return res.status(409).json({ error: 'A record with this unique value already exists' });
  }

  const status = err.status || err.statusCode || 500;
  if (status >= 500) {
    console.error('Server error:', err);
  }
  return res.status(status).json({ error: err.message || 'Internal Server Error' });
}
