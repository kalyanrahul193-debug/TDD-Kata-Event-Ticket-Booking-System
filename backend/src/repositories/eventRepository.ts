import { SQLInputValue } from 'node:sqlite';
import { AppDatabase } from '../db/database';
import { EventRecord } from '../types/domain';

export interface CreateEventParams {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateEventParams {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: string;
  dateTime?: string;
  ticketPrice?: number;
  seatsAvailable?: number;
  updatedAt: string;
}

export interface EventSearchCriteria {
  name?: string;
  venue?: string;
  category?: string;
  q?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: number;
  maxPrice?: number;
  afterDateTime?: string;
}

export interface IEventRepository {
  create(params: CreateEventParams): EventRecord;
  findById(id: string): EventRecord | null;
  findByEventCode(eventCode: string): EventRecord | null;
  findUpcoming(nowIso: string): EventRecord[];
  findAll(): EventRecord[];
  search(criteria: EventSearchCriteria): EventRecord[];
  update(id: string, params: UpdateEventParams): EventRecord | null;
  decrementSeatsIfAvailable(
    id: string,
    tickets: number,
    nowIso: string,
    updatedAt: string
  ): EventRecord | null;
  adjustSeats(id: string, delta: number, updatedAt: string): EventRecord | null;
  delete(id: string): boolean;
}

interface EventRow {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  ticket_price: number;
  seats_available: number;
  created_at: string;
  updated_at: string;
}

export function mapRowToEvent(row: EventRow): EventRecord {
  return {
    id: row.id,
    eventCode: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    dateTime: row.date_time,
    ticketPrice: row.ticket_price,
    seatsAvailable: row.seats_available,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

const SELECT_EVENT_COLUMNS = `
  id, event_code, name, venue, category, date_time,
  ticket_price, seats_available, created_at, updated_at
`;

export class SqliteEventRepository implements IEventRepository {
  constructor(private readonly db: AppDatabase) {}

  create(params: CreateEventParams): EventRecord {
    const stmt = this.db.connection.prepare(
      `INSERT INTO events (
        id, event_code, name, venue, category, date_time,
        ticket_price, seats_available, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    stmt.run(
      params.id,
      params.eventCode,
      params.name,
      params.venue,
      params.category,
      params.dateTime,
      params.ticketPrice,
      params.seatsAvailable,
      params.createdAt,
      params.updatedAt
    );

    return { ...params };
  }

  findById(id: string): EventRecord | null {
    const stmt = this.db.connection.prepare(
      `SELECT ${SELECT_EVENT_COLUMNS} FROM events WHERE id = ?`
    );
    const row = stmt.get(id) as EventRow | undefined;
    return row ? mapRowToEvent(row) : null;
  }

  findByEventCode(eventCode: string): EventRecord | null {
    const stmt = this.db.connection.prepare(
      `SELECT ${SELECT_EVENT_COLUMNS} FROM events WHERE LOWER(event_code) = LOWER(?)`
    );
    const row = stmt.get(eventCode.trim()) as EventRow | undefined;
    return row ? mapRowToEvent(row) : null;
  }

  findUpcoming(nowIso: string): EventRecord[] {
    const stmt = this.db.connection.prepare(
      `SELECT ${SELECT_EVENT_COLUMNS} FROM events WHERE date_time > ? ORDER BY date_time ASC`
    );
    const rows = stmt.all(nowIso) as unknown as EventRow[];
    return rows.map(mapRowToEvent);
  }

  findAll(): EventRecord[] {
    const stmt = this.db.connection.prepare(
      `SELECT ${SELECT_EVENT_COLUMNS} FROM events ORDER BY date_time ASC`
    );
    const rows = stmt.all() as unknown as EventRow[];
    return rows.map(mapRowToEvent);
  }

  search(criteria: EventSearchCriteria): EventRecord[] {
    const conditions: string[] = [];
    const values: SQLInputValue[] = [];

    if (criteria.afterDateTime) {
      conditions.push('date_time > ?');
      values.push(criteria.afterDateTime);
    }
    if (criteria.name) {
      conditions.push('LOWER(name) LIKE LOWER(?)');
      values.push(`%${criteria.name}%`);
    }
    if (criteria.venue) {
      conditions.push('LOWER(venue) LIKE LOWER(?)');
      values.push(`%${criteria.venue}%`);
    }
    if (criteria.category) {
      conditions.push('LOWER(category) = LOWER(?)');
      values.push(criteria.category);
    }
    if (criteria.q) {
      conditions.push(
        '(LOWER(name) LIKE LOWER(?) OR LOWER(venue) LIKE LOWER(?) OR LOWER(event_code) LIKE LOWER(?))'
      );
      const pattern = `%${criteria.q}%`;
      values.push(pattern, pattern, pattern);
    }
    if (criteria.startDate) {
      conditions.push('date_time >= ?');
      values.push(criteria.startDate);
    }
    if (criteria.endDate) {
      conditions.push('date_time <= ?');
      values.push(criteria.endDate);
    }
    if (criteria.minPrice !== undefined) {
      conditions.push('ticket_price >= ?');
      values.push(criteria.minPrice);
    }
    if (criteria.maxPrice !== undefined) {
      conditions.push('ticket_price <= ?');
      values.push(criteria.maxPrice);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `SELECT ${SELECT_EVENT_COLUMNS} FROM events ${whereClause} ORDER BY date_time ASC`;
    const rows = this.db.connection.prepare(sql).all(...values) as unknown as EventRow[];
    return rows.map(mapRowToEvent);
  }

  update(id: string, params: UpdateEventParams): EventRecord | null {
    const existing = this.findById(id);
    if (!existing) {
      return null;
    }

    const next: EventRecord = {
      ...existing,
      eventCode: params.eventCode ?? existing.eventCode,
      name: params.name ?? existing.name,
      venue: params.venue ?? existing.venue,
      category: params.category ?? existing.category,
      dateTime: params.dateTime ?? existing.dateTime,
      ticketPrice: params.ticketPrice ?? existing.ticketPrice,
      seatsAvailable: params.seatsAvailable ?? existing.seatsAvailable,
      updatedAt: params.updatedAt
    };

    const stmt = this.db.connection.prepare(
      `UPDATE events
       SET event_code = ?, name = ?, venue = ?, category = ?,
           date_time = ?, ticket_price = ?, seats_available = ?, updated_at = ?
       WHERE id = ?`
    );
    stmt.run(
      next.eventCode,
      next.name,
      next.venue,
      next.category,
      next.dateTime,
      next.ticketPrice,
      next.seatsAvailable,
      next.updatedAt,
      id
    );

    return next;
  }

  decrementSeatsIfAvailable(
    id: string,
    tickets: number,
    nowIso: string,
    updatedAt: string
  ): EventRecord | null {
    const result = this.db.connection
      .prepare(
        `UPDATE events
         SET seats_available = seats_available - ?, updated_at = ?
         WHERE id = ? AND seats_available >= ? AND date_time > ?`
      )
      .run(tickets, updatedAt, id, tickets, nowIso);

    if (Number(result.changes) === 0) {
      return null;
    }
    return this.findById(id);
  }

  adjustSeats(id: string, delta: number, updatedAt: string): EventRecord | null {
    const result = this.db.connection
      .prepare(
        `UPDATE events
         SET seats_available = seats_available + ?, updated_at = ?
         WHERE id = ? AND seats_available + ? >= 0`
      )
      .run(delta, updatedAt, id, delta);

    if (Number(result.changes) === 0) {
      return null;
    }
    return this.findById(id);
  }

  delete(id: string): boolean {
    const result = this.db.connection.prepare('DELETE FROM events WHERE id = ?').run(id);
    return Number(result.changes) > 0;
  }
}
