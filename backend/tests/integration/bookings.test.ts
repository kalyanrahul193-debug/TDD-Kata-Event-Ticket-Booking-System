import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { createDatabase, type AppDatabase } from '../../src/db/database';

const ADMIN_SECRET = 'booking-admin-secret';

function futureIso(daysFromNow: number): string {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
}

function pastIso(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

describe('Bookings & Seat Management API (Integration)', () => {
  let dbPath: string;
  let db: AppDatabase;
  let adminToken: string;
  let aliceToken: string;
  let bobToken: string;

  beforeEach(async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ticket-kata-bookings-'));
    dbPath = path.join(tempDir, 'test.db');
    db = createDatabase(dbPath);
    const app = createApp(db, { adminRegistrationSecret: ADMIN_SECRET });

    const adminRes = await request(app).post('/api/auth/register').send({
      name: 'Admin',
      email: 'admin@example.com',
      password: 'Password123',
      role: 'admin',
      adminSecret: ADMIN_SECRET
    });
    adminToken = adminRes.body.token;

    const aliceRes = await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123'
    });
    aliceToken = aliceRes.body.token;

    const bobRes = await request(app).post('/api/auth/register').send({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'Password123'
    });
    bobToken = bobRes.body.token;
  });

  afterEach(() => {
    db.close();
    fs.rmSync(path.dirname(dbPath), { recursive: true, force: true });
  });

  it('books tickets, calculates totalPrice at booking time, and decrements seats', async () => {
    const app = createApp(db, { adminRegistrationSecret: ADMIN_SECRET });

    const eventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'CONC-101',
        name: 'Indie Electronic Fest',
        venue: 'Skyline Amphitheatre',
        category: 'concert',
        dateTime: futureIso(10),
        ticketPrice: 45.5,
        seatsAvailable: 10
      });
    const eventId = eventRes.body.event.id;

    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ tickets: 3 });

    expect(bookRes.status).toBe(201);
    expect(bookRes.body.booking).toMatchObject({
      id: expect.any(String),
      eventId,
      tickets: 3,
      totalPrice: 136.5,
      status: 'confirmed',
      bookedAt: expect.any(String)
    });
    expect(bookRes.body.event.seatsAvailable).toBe(7);

    // Admin updates ticket price later; existing booking totalPrice must remain unchanged
    await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketPrice: 99 });

    const myBookingsRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${aliceToken}`);

    expect(myBookingsRes.status).toBe(200);
    expect(myBookingsRes.body.bookings).toHaveLength(1);
    expect(myBookingsRes.body.bookings[0].totalPrice).toBe(136.5);
    expect(myBookingsRes.body.bookings[0].event.seatsAvailable).toBe(7);
  });

  it('rejects invalid ticket counts and over-capacity bookings without changing seats', async () => {
    const app = createApp(db, { adminRegistrationSecret: ADMIN_SECRET });

    const eventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'LIMITED-5',
        name: 'Intimate Acoustic Set',
        venue: 'Velvet Room',
        category: 'concert',
        dateTime: futureIso(5),
        ticketPrice: 50,
        seatsAvailable: 4
      });
    const eventId = eventRes.body.event.id;

    for (const badPayload of [
      { tickets: 0 },
      { tickets: -2 },
      { tickets: 1.5 },
      { tickets: '2' },
      {}
    ]) {
      const res = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send(badPayload);
      expect(res.status).toBe(400);
    }

    const tooMany = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ tickets: 5 });
    expect(tooMany.status).toBe(400);
    expect(tooMany.body.error).toMatch(/seats/i);

    const eventsRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(eventsRes.body.events[0].seatsAvailable).toBe(4);
  });

  it('rejects booking an event whose date and time have already passed', async () => {
    const app = createApp(db, { adminRegistrationSecret: ADMIN_SECRET });

    const pastEvent = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'OLD-1',
        name: 'Yesterday Expo',
        venue: 'Expo Center',
        category: 'conference',
        dateTime: pastIso(1),
        ticketPrice: 30,
        seatsAvailable: 20
      });
    const eventId = pastEvent.body.event.id;

    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ tickets: 2 });

    expect(bookRes.status).toBe(400);
    expect(bookRes.body.error).toMatch(/past|started/i);

    const allEventsRes = await request(app)
      .get('/api/events?includePast=true')
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(allEventsRes.body.events[0].seatsAvailable).toBe(20);
  });

  it('prevents overselling under concurrent booking requests', async () => {
    const app = createApp(db, { adminRegistrationSecret: ADMIN_SECRET });

    const eventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'RACE-1',
        name: 'High Demand Finals',
        venue: 'Arena',
        category: 'sports',
        dateTime: futureIso(3),
        ticketPrice: 100,
        seatsAvailable: 4
      });
    const eventId = eventRes.body.event.id;

    const [aliceAttempt, bobAttempt] = await Promise.all([
      request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 3 }),
      request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${bobToken}`)
        .send({ tickets: 3 })
    ]);

    const statuses = [aliceAttempt.status, bobAttempt.status].sort();
    expect(statuses).toEqual([201, 400]);

    const eventsRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(eventsRes.body.events[0].seatsAvailable).toBe(1);
  });

  it('allows only admins to add seats with valid whole-number counts', async () => {
    const app = createApp(db, { adminRegistrationSecret: ADMIN_SECRET });

    const eventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'SEATS-1',
        name: 'Theatre Premiere',
        venue: 'Grand Theatre',
        category: 'theatre',
        dateTime: futureIso(7),
        ticketPrice: 65,
        seatsAvailable: 10
      });
    const eventId = eventRes.body.event.id;

    const userAttempt = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ seats: 25 });
    expect(userAttempt.status).toBe(403);

    const invalidSeats = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 0 });
    expect(invalidSeats.status).toBe(400);

    const adminAdd = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 50 });
    expect(adminAdd.status).toBe(200);
    expect(adminAdd.body.event.seatsAvailable).toBe(60);
  });

  it('returns only the authenticated user bookings on GET /api/bookings/me', async () => {
    const app = createApp(db, { adminRegistrationSecret: ADMIN_SECRET });

    const eventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'MINE-1',
        name: 'Comedy Gala',
        venue: 'Laugh Factory',
        category: 'theatre',
        dateTime: futureIso(6),
        ticketPrice: 35,
        seatsAvailable: 30
      });
    const eventId = eventRes.body.event.id;

    await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ tickets: 2 });

    await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ tickets: 4 });

    const aliceBookings = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(aliceBookings.status).toBe(200);
    expect(aliceBookings.body.bookings).toHaveLength(1);
    expect(aliceBookings.body.bookings[0].tickets).toBe(2);

    const bobBookings = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${bobToken}`);
    expect(bobBookings.status).toBe(200);
    expect(bobBookings.body.bookings).toHaveLength(1);
    expect(bobBookings.body.bookings[0].tickets).toBe(4);
  });

  it('enforces cancellation rules: owner-only, once-only, before event starts, and restores seats', async () => {
    const app = createApp(db, { adminRegistrationSecret: ADMIN_SECRET });

    const eventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'CANC-1',
        name: 'Tech Summit',
        venue: 'Convention Plaza',
        category: 'conference',
        dateTime: futureIso(4),
        ticketPrice: 100,
        seatsAvailable: 10
      });
    const eventId = eventRes.body.event.id;

    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ tickets: 3 });
    const bookingId = bookRes.body.booking.id;

    // Another user (even admin) cannot cancel Alice's booking
    const bobCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(bobCancel.status).toBe(403);

    const adminCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminCancel.status).toBe(403);

    // Owner cancels successfully
    const aliceCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(aliceCancel.status).toBe(200);
    expect(aliceCancel.body.booking.status).toBe('cancelled');
    expect(aliceCancel.body.event.seatsAvailable).toBe(10);

    // Cannot cancel twice
    const doubleCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(doubleCancel.status).toBe(400);
    expect(doubleCancel.body.error).toMatch(/already/i);

    // Booking for an event that later starts cannot be cancelled after start time
    const bookAgain = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ tickets: 2 });
    const lateBookingId = bookAgain.body.booking.id;

    await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ dateTime: pastIso(1) });

    const lateCancel = await request(app)
      .post(`/api/bookings/${lateBookingId}/cancel`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(lateCancel.status).toBe(400);
    expect(lateCancel.body.error).toMatch(/started|past/i);
  });
});
