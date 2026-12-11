import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { createDatabase, type AppDatabase } from '../../src/db/database';

describe('Authentication & Persistent Database API (Integration)', () => {
  let dbPath: string;
  let db: AppDatabase;

  beforeEach(() => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ticket-kata-auth-'));
    dbPath = path.join(tempDir, 'test.db');
    db = createDatabase(dbPath);
  });

  afterEach(() => {
    db.close();
    fs.rmSync(path.dirname(dbPath), { recursive: true, force: true });
  });

  it('persists data to a real SQLite file on disk (not in-memory)', async () => {
    const app = createApp(db);

    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Alice Walker',
      email: 'alice@example.com',
      password: 'Password123'
    });

    expect(regRes.status).toBe(201);
    expect(fs.existsSync(dbPath)).toBe(true);
    expect(fs.statSync(dbPath).size).toBeGreaterThan(0);

    // Reopen database from disk to verify true persistence across connections
    db.close();
    db = createDatabase(dbPath);
    const reopenedApp = createApp(db);

    const loginRes = await request(reopenedApp).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'Password123'
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.email).toBe('alice@example.com');
  });

  it('registers a new user with hashed password and returns a JWT token', async () => {
    const app = createApp(db);

    const res = await request(app).post('/api/auth/register').send({
      name: 'Bob Builder',
      email: 'bob@example.com',
      password: 'SecurePass99'
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTypeOf('string');
    expect(res.body.token.split('.')).toHaveLength(3);
    expect(res.body.user).toEqual({
      id: expect.any(String),
      name: 'Bob Builder',
      email: 'bob@example.com',
      role: 'user'
    });
    expect(res.body.user.password).toBeUndefined();
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it('rejects duplicate email registration case-insensitively', async () => {
    const app = createApp(db);

    await request(app).post('/api/auth/register').send({
      name: 'Clara Oswald',
      email: 'clara@example.com',
      password: 'Password123'
    });

    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Clara Two',
      email: 'CLARA@example.com',
      password: 'Password123'
    });

    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error).toMatch(/already/i);
  });

  it('rejects invalid registration payloads with 400 and clear error messages', async () => {
    const app = createApp(db);

    const badEmail = await request(app).post('/api/auth/register').send({
      name: 'Test User',
      email: 'not-an-email',
      password: 'Password123'
    });
    expect(badEmail.status).toBe(400);
    expect(badEmail.body.error).toBeTruthy();

    const shortPass = await request(app).post('/api/auth/register').send({
      name: 'Test User',
      email: 'valid@example.com',
      password: '123'
    });
    expect(shortPass.status).toBe(400);
    expect(shortPass.body.error).toMatch(/password/i);

    const missingName = await request(app).post('/api/auth/register').send({
      name: '   ',
      email: 'valid@example.com',
      password: 'Password123'
    });
    expect(missingName.status).toBe(400);
    expect(missingName.body.error).toMatch(/name/i);
  });

  it('prevents self-registering as admin without authorization', async () => {
    const app = createApp(db);

    const res = await request(app).post('/api/auth/register').send({
      name: 'Sneaky User',
      email: 'sneaky@example.com',
      password: 'Password123',
      role: 'admin'
    });

    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/admin/i);
  });

  it('authenticates valid credentials on login and rejects invalid ones', async () => {
    const app = createApp(db);

    await request(app).post('/api/auth/register').send({
      name: 'Diana Prince',
      email: 'diana@example.com',
      password: 'WonderPassword1'
    });

    const successRes = await request(app).post('/api/auth/login').send({
      email: 'DIANA@example.com',
      password: 'WonderPassword1'
    });

    expect(successRes.status).toBe(200);
    expect(successRes.body.token).toBeTypeOf('string');
    expect(successRes.body.user.email).toBe('diana@example.com');
    expect(successRes.body.user.role).toBe('user');

    const wrongPassRes = await request(app).post('/api/auth/login').send({
      email: 'diana@example.com',
      password: 'WrongPassword'
    });
    expect(wrongPassRes.status).toBe(401);
    expect(wrongPassRes.body.error).toMatch(/invalid/i);

    const unknownEmailRes = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'WonderPassword1'
    });
    expect(unknownEmailRes.status).toBe(401);
  });

  it('rejects unauthenticated requests to protected endpoints', async () => {
    const app = createApp(db);

    const eventsRes = await request(app).get('/api/events');
    expect(eventsRes.status).toBe(401);

    const badTokenRes = await request(app)
      .get('/api/events')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(badTokenRes.status).toBe(401);
  });
});
