import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export interface AppDatabase {
  connection: DatabaseSync;
  dbPath: string;
  transaction<T>(fn: () => T): T;
  close(): void;
}

/**
 * Opens or initializes a persistent file-backed SQLite database.
 * In-memory databases (":memory:") are explicitly disallowed by requirements.
 */
export function createDatabase(dbPath: string): AppDatabase {
  const trimmed = dbPath.trim();
  if (!trimmed || trimmed === ':memory:' || trimmed.startsWith('file::memory:')) {
    throw new Error('In-memory SQLite databases are not permitted; provide a file path.');
  }

  const resolvedPath = path.resolve(trimmed);
  fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });

  const connection = new DatabaseSync(resolvedPath, {
    enableForeignKeyConstraints: true,
    timeout: 5000
  });

  connection.exec('PRAGMA journal_mode = WAL;');
  connection.exec('PRAGMA foreign_keys = ON;');

  applySchema(connection);

  return {
    connection,
    dbPath: resolvedPath,
    transaction<T>(fn: () => T): T {
      connection.exec('BEGIN IMMEDIATE');
      try {
        const result = fn();
        connection.exec('COMMIT');
        return result;
      } catch (err) {
        try {
          connection.exec('ROLLBACK');
        } catch {
          // Ignore rollback error if transaction was already closed
        }
        throw err;
      }
    },
    close(): void {
      if (connection.isOpen) {
        connection.close();
      }
    }
  };
}

function applySchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('user', 'admin')) DEFAULT 'user',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      event_code TEXT NOT NULL UNIQUE COLLATE NOCASE,
      name TEXT NOT NULL,
      venue TEXT NOT NULL,
      category TEXT NOT NULL,
      date_time TEXT NOT NULL,
      ticket_price REAL NOT NULL CHECK (ticket_price >= 0),
      seats_available INTEGER NOT NULL CHECK (seats_available >= 0),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_events_date_time ON events (date_time);
    CREATE INDEX IF NOT EXISTS idx_events_category ON events (category);

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      event_id TEXT NOT NULL,
      tickets INTEGER NOT NULL CHECK (tickets >= 1),
      unit_price REAL NOT NULL CHECK (unit_price >= 0),
      total_price REAL NOT NULL CHECK (total_price >= 0),
      booked_at TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('confirmed', 'cancelled')) DEFAULT 'confirmed',
      cancelled_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
      FOREIGN KEY (event_id) REFERENCES events (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings (user_id);
    CREATE INDEX IF NOT EXISTS idx_bookings_event_id ON bookings (event_id);
  `);
}
