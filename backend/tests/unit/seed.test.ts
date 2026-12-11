import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDatabase, type AppDatabase } from '../../src/db/database';
import { seedDatabase } from '../../src/db/seed';
import { SqliteEventRepository } from '../../src/repositories/eventRepository';
import { SqliteUserRepository } from '../../src/repositories/userRepository';

describe('seedDatabase (Unit)', () => {
  let dbPath: string;
  let db: AppDatabase;

  beforeEach(() => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ticket-kata-seed-'));
    dbPath = path.join(dir, 'seed.db');
    db = createDatabase(dbPath);
  });

  afterEach(() => {
    db.close();
    fs.rmSync(path.dirname(dbPath), { recursive: true, force: true });
  });

  it('seeds admin, demo user, and sample events idempotently', async () => {
    await seedDatabase(db);
    await seedDatabase(db);

    const userRepo = new SqliteUserRepository(db);
    const eventRepo = new SqliteEventRepository(db);

    expect(userRepo.findByEmail('admin@stagepass.dev')?.role).toBe('admin');
    expect(userRepo.findByEmail('alex@stagepass.dev')?.role).toBe('user');
    expect(eventRepo.findAll()).toHaveLength(6);
  });
});
