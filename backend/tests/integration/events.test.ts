import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { createDatabase, type AppDatabase } from '../../src/db/database';

const ADMIN_SECRET = 'test-admin-secret';

function futureIso(daysFromNow: number): string {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
}

function pastIso(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

describe('Events API (Integration)', () => {
  let dbPath: string;
  let db: AppDatabase;
  let adminToken: string;
  let userToken: string;

  beforeEach(async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ticket-kata-events-'));
    dbPath = path.join(tempDir, 'test.db');
    db = createDatabase(dbPath);
    const app = createApp(db, { adminRegistrationSecret: ADMIN_SECRET });

    const adminRes = await request(app).post('/api/auth/register').send({
      name: 'Admin User',
      email: 'admin@example.com',
      password: 'Password123',
      role: 'admin',
      adminSecret: ADMIN_SECRET
    });
    adminToken = adminRes.body.token;

    const userRes = await request(app).post('/api/auth/register').send({
      name: 'Regular User',
      email: 'user@example.com',
      password: 'Password123'
    });
    userToken = userRes.body.token;
  });

  afterEach(() => {
    db.close();
    fs.rmSync(path.dirname(dbPath), { recursive: true, force: true });
  });

  it('allows admin to create events and rejects non-admin creation with 403', async () => {
    const app = createApp(db, { adminRegistrationSecret: ADMIN_SECRET });

    const payload = {
      eventCode: 'CONF-2026-01',
      name: 'Global Craft Summit',
      venue: 'Bengaluru Convention Center',
      category: 'conference',
      dateTime: futureIso(10),
      ticketPrice: 149.5,
      seatsAvailable: 200
    };

    const userAttempt = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send(payload);
    expect(userAttempt.status).toBe(403);

    const adminAttempt = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload);

    expect(adminAttempt.status).toBe(201);
    expect(adminAttempt.body.event).toMatchObject({
      id: expect.any(String),
      eventCode: 'CONF-2026-01',
      name: 'Global Craft Summit',
      venue: 'Bengaluru Convention Center',
      category: 'conference',
      ticketPrice: 149.5,
      seatsAvailable: 200
    });
  });

  it('enforces unique eventCode on create and update (case-insensitive)', async () => {
    const app = createApp(db, { adminRegistrationSecret: ADMIN_SECRET });

    const first = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'ROCK-001',
        name: 'Rock Night',
        venue: 'City Arena',
        category: 'concert',
        dateTime: futureIso(5),
        ticketPrice: 60,
        seatsAvailable: 100
      });
    expect(first.status).toBe(201);

    const duplicate = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'rock-001',
        name: 'Another Show',
        venue: 'Other Hall',
        category: 'concert',
        dateTime: futureIso(6),
        ticketPrice: 70,
        seatsAvailable: 50
      });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error).toMatch(/event code/i);

    const second = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'JAZZ-002',
        name: 'Jazz Evening',
        venue: 'Blue Note',
        category: 'concert',
        dateTime: futureIso(7),
        ticketPrice: 80,
        seatsAvailable: 40
      });
    expect(second.status).toBe(201);

    // Updating second event with first event's code must be rejected
    const updateCollision = await request(app)
      .put(`/api/events/${second.body.event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ eventCode: 'ROCK-001' });
    expect(updateCollision.status).toBe(409);
    expect(updateCollision.body.error).toMatch(/event code/i);

    // Updating second event while keeping its own code must succeed
    const updateSameCode = await request(app)
      .put(`/api/events/${second.body.event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ eventCode: 'JAZZ-002', ticketPrice: 85 });
    expect(updateSameCode.status).toBe(200);
    expect(updateSameCode.body.event.ticketPrice).toBe(85);
  });

  it('validates event payload fields on creation', async () => {
    const app = createApp(db, { adminRegistrationSecret: ADMIN_SECRET });

    const negativePrice = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'BAD-1',
        name: 'Bad Price',
        venue: 'Hall',
        category: 'theatre',
        dateTime: futureIso(3),
        ticketPrice: -10,
        seatsAvailable: 10
      });
    expect(negativePrice.status).toBe(400);

    const fractionalSeats = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'BAD-2',
        name: 'Bad Seats',
        venue: 'Hall',
        category: 'theatre',
        dateTime: futureIso(3),
        ticketPrice: 25,
        seatsAvailable: 10.5
      });
    expect(fractionalSeats.status).toBe(400);

    const invalidDate = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'BAD-3',
        name: 'Bad Date',
        venue: 'Hall',
        category: 'theatre',
        dateTime: 'not-a-date',
        ticketPrice: 25,
        seatsAvailable: 10
      });
    expect(invalidDate.status).toBe(400);
  });

  it('lists only upcoming events sorted chronologically on GET /api/events', async () => {
    const app = createApp(db, { adminRegistrationSecret: ADMIN_SECRET });

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'PAST-1',
        name: 'Past Concert',
        venue: 'Old Hall',
        category: 'concert',
        dateTime: pastIso(2),
        ticketPrice: 40,
        seatsAvailable: 100
      });

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'FUT-2',
        name: 'Later Conference',
        venue: 'Tech Park',
        category: 'conference',
        dateTime: futureIso(12),
        ticketPrice: 120,
        seatsAvailable: 100
      });

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'FUT-1',
        name: 'Sooner Match',
        venue: 'National Stadium',
        category: 'sports',
        dateTime: futureIso(3),
        ticketPrice: 55,
        seatsAvailable: 100
      });

    const listRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'FUT-1',
      'FUT-2'
    ]);

    const allRes = await request(app)
      .get('/api/events?includePast=true')
      .set('Authorization', `Bearer ${userToken}`);
    expect(allRes.status).toBe(200);
    expect(allRes.body.events).toHaveLength(3);
  });

  it('searches events by name, venue, category, date range, and price range', async () => {
    const app = createApp(db, { adminRegistrationSecret: ADMIN_SECRET });

    const events = [
      {
        eventCode: 'SRCH-1',
        name: 'Symphony Under Stars',
        venue: 'Grand Opera House',
        category: 'concert',
        dateTime: futureIso(5),
        ticketPrice: 75,
        seatsAvailable: 120
      },
      {
        eventCode: 'SRCH-2',
        name: 'AI Craft Workshop',
        venue: 'Innovation Hub',
        category: 'conference',
        dateTime: futureIso(15),
        ticketPrice: 250,
        seatsAvailable: 50
      },
      {
        eventCode: 'SRCH-3',
        name: 'Championship Finals',
        venue: 'Grand Stadium',
        category: 'sports',
        dateTime: futureIso(25),
        ticketPrice: 45,
        seatsAvailable: 500
      }
    ];

    for (const evt of events) {
      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(evt);
    }

    const byName = await request(app)
      .get('/api/events/search?name=symphony')
      .set('Authorization', `Bearer ${userToken}`);
    expect(byName.status).toBe(200);
    expect(byName.body.events).toHaveLength(1);
    expect(byName.body.events[0].eventCode).toBe('SRCH-1');

    const byVenue = await request(app)
      .get('/api/events/search?venue=Grand')
      .set('Authorization', `Bearer ${userToken}`);
    expect(byVenue.status).toBe(200);
    expect(byVenue.body.events).toHaveLength(2);

    const byCategory = await request(app)
      .get('/api/events/search?category=CONFERENCE')
      .set('Authorization', `Bearer ${userToken}`);
    expect(byCategory.status).toBe(200);
    expect(byCategory.body.events).toHaveLength(1);
    expect(byCategory.body.events[0].eventCode).toBe('SRCH-2');

    const byPriceRange = await request(app)
      .get('/api/events/search?minPrice=50&maxPrice=100')
      .set('Authorization', `Bearer ${userToken}`);
    expect(byPriceRange.status).toBe(200);
    expect(byPriceRange.body.events).toHaveLength(1);
    expect(byPriceRange.body.events[0].eventCode).toBe('SRCH-1');

    const byDateRange = await request(app)
      .get(`/api/events/search?startDate=${futureIso(10)}&endDate=${futureIso(20)}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(byDateRange.status).toBe(200);
    expect(byDateRange.body.events).toHaveLength(1);
    expect(byDateRange.body.events[0].eventCode).toBe('SRCH-2');

    const invalidPriceRange = await request(app)
      .get('/api/events/search?minPrice=200&maxPrice=50')
      .set('Authorization', `Bearer ${userToken}`);
    expect(invalidPriceRange.status).toBe(400);
  });

  it('allows admin to update and delete events, while rejecting non-admins', async () => {
    const app = createApp(db, { adminRegistrationSecret: ADMIN_SECRET });

    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'THEATRE-9',
        name: 'Hamlet Live',
        venue: 'Royal Theatre',
        category: 'theatre',
        dateTime: futureIso(8),
        ticketPrice: 90,
        seatsAvailable: 60
      });
    const eventId = createRes.body.event.id;

    const userUpdate = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Hacked Name' });
    expect(userUpdate.status).toBe(403);

    const adminUpdate = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Hamlet Encore', venue: 'National Playhouse' });
    expect(adminUpdate.status).toBe(200);
    expect(adminUpdate.body.event.name).toBe('Hamlet Encore');
    expect(adminUpdate.body.event.venue).toBe('National Playhouse');

    const userDelete = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(userDelete.status).toBe(403);

    const adminDelete = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminDelete.status).toBe(200);

    const missingDelete = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(missingDelete.status).toBe(404);
  });
});
