import cors from 'cors';
import express, { Express, Router } from 'express';
import { getConfig } from './config/env';
import { AuthController } from './controllers/authController';
import { AppDatabase } from './db/database';
import { createAuthenticateMiddleware } from './middleware/authMiddleware';
import { errorHandler } from './middleware/errorHandler';
import { SqliteUserRepository } from './repositories/userRepository';
import { createAuthRoutes } from './routes/authRoutes';
import { AuthService } from './services/authService';

export interface CreateAppOptions {
  jwtSecret?: string;
  jwtExpiresIn?: string;
  corsOrigin?: string;
  adminRegistrationSecret?: string;
}

export function createApp(db: AppDatabase, options: CreateAppOptions = {}): Express {
  const config = getConfig();
  const app = express();

  app.use(
    cors({
      origin: options.corsOrigin ?? config.corsOrigin,
      credentials: true
    })
  );
  app.use(express.json());

  const userRepository = new SqliteUserRepository(db);
  const authService = new AuthService(userRepository, {
    jwtSecret: options.jwtSecret ?? config.jwtSecret,
    jwtExpiresIn: options.jwtExpiresIn ?? config.jwtExpiresIn,
    adminRegistrationSecret:
      options.adminRegistrationSecret ?? config.adminRegistrationSecret
  });

  const authenticate = createAuthenticateMiddleware(authService);
  const authController = new AuthController(authService);

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok', database: 'sqlite' });
  });

  app.use('/api/auth', createAuthRoutes(authController));

  // Protected event routes placeholder (expanded in subsequent TDD cycles)
  const protectedEventsRouter = Router();
  protectedEventsRouter.use(authenticate);
  app.use('/api/events', protectedEventsRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
  });

  app.use(errorHandler);

  return app;
}
