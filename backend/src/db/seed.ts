import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { AppDatabase } from './database';
import { SqliteEventRepository } from '../repositories/eventRepository';
import { SqliteUserRepository } from '../repositories/userRepository';

function daysFromNow(days: number, hourUtc: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date.toISOString();
}

export async function seedDatabase(db: AppDatabase): Promise<void> {
  const userRepo = new SqliteUserRepository(db);
  const eventRepo = new SqliteEventRepository(db);

  const existingAdmin = userRepo.findByEmail('admin@stagepass.dev');
  if (!existingAdmin) {
    const adminHash = await bcrypt.hash('Admin@123', 10);
    userRepo.create({
      id: randomUUID(),
      name: 'StagePass Admin',
      email: 'admin@stagepass.dev',
      passwordHash: adminHash,
      role: 'admin',
      createdAt: new Date().toISOString()
    });
  }

  const existingUser = userRepo.findByEmail('alex@stagepass.dev');
  if (!existingUser) {
    const userHash = await bcrypt.hash('User@123', 10);
    userRepo.create({
      id: randomUUID(),
      name: 'Alex Mercer',
      email: 'alex@stagepass.dev',
      passwordHash: userHash,
      role: 'user',
      createdAt: new Date().toISOString()
    });
  }

  const sampleEvents = [
    {
      eventCode: 'CONC-2026-001',
      name: 'Midnight Neon Symphony',
      venue: 'Symphony Hall, Bengaluru',
      category: 'concert',
      dateTime: daysFromNow(6, 19),
      ticketPrice: 79.0,
      seatsAvailable: 140
    },
    {
      eventCode: 'CONF-2026-014',
      name: 'Software Craft & TDD Summit',
      venue: 'Conrad Convention Center',
      category: 'conference',
      dateTime: daysFromNow(12, 9),
      ticketPrice: 149.0,
      seatsAvailable: 85
    },
    {
      eventCode: 'SPRT-2026-008',
      name: 'Premier T20 Floodlight Clash',
      venue: 'Chinnaswamy Stadium',
      category: 'sports',
      dateTime: daysFromNow(18, 14),
      ticketPrice: 55.0,
      seatsAvailable: 220
    },
    {
      eventCode: 'THTR-2026-021',
      name: 'The Glass Menagerie Revival',
      venue: 'Ranga Shankara Theatre',
      category: 'theatre',
      dateTime: daysFromNow(24, 18),
      ticketPrice: 42.5,
      seatsAvailable: 12
    },
    {
      eventCode: 'CONC-2026-099',
      name: 'Acoustic Rooftop Sessions (Sold Out)',
      venue: 'Skyline Lounge, Indiranagar',
      category: 'concert',
      dateTime: daysFromNow(9, 20),
      ticketPrice: 65.0,
      seatsAvailable: 0
    },
    {
      eventCode: 'CONF-2026-000',
      name: 'Foundations of Clean Architecture (Past)',
      venue: 'Tech Hub Auditorium',
      category: 'conference',
      dateTime: daysFromNow(-3, 10),
      ticketPrice: 99.0,
      seatsAvailable: 30
    }
  ];

  const now = new Date().toISOString();
  for (const evt of sampleEvents) {
    if (!eventRepo.findByEventCode(evt.eventCode)) {
      eventRepo.create({
        id: randomUUID(),
        ...evt,
        createdAt: now,
        updatedAt: now
      });
    }
  }
}
