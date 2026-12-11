import cors from 'cors';
import express, { Express } from 'express';
import { getConfig } from './config/env';
import { AuthController } from './controllers/authController';
import { BookingController } from './controllers/bookingController';
import { EventController } from './controllers/eventController';
import { AppDatabase } from './db/database';
import { createAuthenticateMiddleware } from './middleware/authMiddleware';
import { errorHandler } from './middleware/errorHandler';
import { SqliteBookingRepository } from './repositories/bookingRepository';
import { SqliteEventRepository } from './repositories/eventRepository';
import { SqliteUserRepository } from './repositories/userRepository';
import { createAuthRoutes } from './routes/authRoutes';
import { createBookingRoutes } from './routes/bookingRoutes';
import { createEventRoutes } from './routes/eventRoutes';
import { AuthService } from './services/authService';
import { BookingService } from './services/bookingService';
import { EventService } from './services/eventService';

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
  const eventRepository = new SqliteEventRepository(db);
  const bookingRepository = new SqliteBookingRepository(db);

  const authService = new AuthService(userRepository, {
    jwtSecret: options.jwtSecret ?? config.jwtSecret,
    jwtExpiresIn: options.jwtExpiresIn ?? config.jwtExpiresIn,
    adminRegistrationSecret:
      options.adminRegistrationSecret ?? config.adminRegistrationSecret
  });
  const eventService = new EventService(eventRepository);
  const bookingService = new BookingService(db, eventRepository, bookingRepository);

  const authenticate = createAuthenticateMiddleware(authService);
  const authController = new AuthController(authService);
  const eventController = new EventController(eventService);
  const bookingController = new BookingController(bookingService);

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok', database: 'sqlite' });
  });

  app.use('/api/auth', createAuthRoutes(authController));
  app.use('/api/events', createEventRoutes(eventController, bookingController, authenticate));
  app.use('/api/bookings', createBookingRoutes(bookingController, authenticate));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
  });

  app.use(errorHandler);

  return app;
}
