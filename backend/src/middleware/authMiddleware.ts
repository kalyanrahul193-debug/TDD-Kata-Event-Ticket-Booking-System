import { NextFunction, Request, Response } from 'express';
import { AuthService } from '../services/authService';
import { AuthTokenPayload } from '../types/domain';
import { ForbiddenError, UnauthorizedError } from '../utils/errors';

export interface AuthenticatedRequest extends Request {
  user?: AuthTokenPayload;
}

export function createAuthenticateMiddleware(authService: AuthService) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(new UnauthorizedError('Missing or malformed Authorization header'));
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      next(new UnauthorizedError('Authentication token is required'));
      return;
    }

    try {
      req.user = authService.verifyToken(token);
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireAdmin(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    next(new UnauthorizedError('Authentication required'));
    return;
  }
  if (req.user.role !== 'admin') {
    next(new ForbiddenError('Admin privileges are required for this action'));
    return;
  }
  next();
}
