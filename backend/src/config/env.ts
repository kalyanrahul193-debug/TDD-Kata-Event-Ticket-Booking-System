import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config();

export interface AppConfig {
  port: number;
  jwtSecret: string;
  jwtExpiresIn: string;
  databasePath: string;
  corsOrigin: string;
  adminRegistrationSecret: string | undefined;
}

export function getConfig(): AppConfig {
  return {
    port: Number(process.env.PORT) || 4000,
    jwtSecret: process.env.JWT_SECRET || 'stagepass-dev-secret-change-in-prod',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
    databasePath:
      process.env.DATABASE_PATH || path.resolve(process.cwd(), 'data', 'event-booking.db'),
    corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    adminRegistrationSecret: process.env.ADMIN_REGISTRATION_SECRET || undefined
  };
}
