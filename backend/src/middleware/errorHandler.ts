import { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/errors';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: 'Malformed JSON request body' });
    return;
  }

  // Handle SQLite constraint errors defensively in case of race conditions
  if (err instanceof Error && err.message.includes('UNIQUE constraint failed')) {
    res.status(409).json({ error: 'Resource already exists with that unique identifier' });
    return;
  }

  res.status(500).json({ error: 'Internal server error' });
}
