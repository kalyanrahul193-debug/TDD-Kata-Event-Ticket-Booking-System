import { AppDatabase } from '../db/database';
import { BookingRecord, BookingStatus, BookingWithEvent } from '../types/domain';
import { mapRowToEvent } from './eventRepository';

export interface CreateBookingParams {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPrice: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
}

export interface IBookingRepository {
  create(params: CreateBookingParams): BookingRecord;
  findById(id: string): BookingRecord | null;
  findByUserIdWithEvents(userId: string): BookingWithEvent[];
  markCancelled(id: string, cancelledAt: string): BookingRecord | null;
}

interface BookingRow {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  unit_price: number;
  total_price: number;
  booked_at: string;
  status: BookingStatus;
  cancelled_at: string | null;
}

interface BookingJoinRow extends BookingRow {
  e_id: string;
  e_event_code: string;
  e_name: string;
  e_venue: string;
  e_category: string;
  e_date_time: string;
  e_ticket_price: number;
  e_seats_available: number;
  e_created_at: string;
  e_updated_at: string;
}

function mapRowToBooking(row: BookingRow): BookingRecord {
  return {
    id: row.id,
    userId: row.user_id,
    eventId: row.event_id,
    tickets: row.tickets,
    unitPrice: row.unit_price,
    totalPrice: row.total_price,
    bookedAt: row.booked_at,
    status: row.status,
    cancelledAt: row.cancelled_at
  };
}

export class SqliteBookingRepository implements IBookingRepository {
  constructor(private readonly db: AppDatabase) {}

  create(params: CreateBookingParams): BookingRecord {
    this.db.connection
      .prepare(
        `INSERT INTO bookings (
          id, user_id, event_id, tickets, unit_price, total_price, booked_at, status, cancelled_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`
      )
      .run(
        params.id,
        params.userId,
        params.eventId,
        params.tickets,
        params.unitPrice,
        params.totalPrice,
        params.bookedAt,
        params.status
      );

    return {
      ...params,
      cancelledAt: null
    };
  }

  findById(id: string): BookingRecord | null {
    const row = this.db.connection
      .prepare(
        `SELECT id, user_id, event_id, tickets, unit_price, total_price, booked_at, status, cancelled_at
         FROM bookings WHERE id = ?`
      )
      .get(id) as BookingRow | undefined;

    return row ? mapRowToBooking(row) : null;
  }

  findByUserIdWithEvents(userId: string): BookingWithEvent[] {
    const rows = this.db.connection
      .prepare(
        `SELECT
           b.id, b.user_id, b.event_id, b.tickets, b.unit_price, b.total_price,
           b.booked_at, b.status, b.cancelled_at,
           e.id AS e_id, e.event_code AS e_event_code, e.name AS e_name,
           e.venue AS e_venue, e.category AS e_category, e.date_time AS e_date_time,
           e.ticket_price AS e_ticket_price, e.seats_available AS e_seats_available,
           e.created_at AS e_created_at, e.updated_at AS e_updated_at
         FROM bookings b
         INNER JOIN events e ON e.id = b.event_id
         WHERE b.user_id = ?
         ORDER BY b.booked_at DESC`
      )
      .all(userId) as unknown as BookingJoinRow[];

    return rows.map((row) => ({
      ...mapRowToBooking(row),
      event: mapRowToEvent({
        id: row.e_id,
        event_code: row.e_event_code,
        name: row.e_name,
        venue: row.e_venue,
        category: row.e_category,
        date_time: row.e_date_time,
        ticket_price: row.e_ticket_price,
        seats_available: row.e_seats_available,
        created_at: row.e_created_at,
        updated_at: row.e_updated_at
      })
    }));
  }

  markCancelled(id: string, cancelledAt: string): BookingRecord | null {
    const result = this.db.connection
      .prepare(
        `UPDATE bookings
         SET status = 'cancelled', cancelled_at = ?
         WHERE id = ? AND status = 'confirmed'`
      )
      .run(cancelledAt, id);

    if (Number(result.changes) === 0) {
      return null;
    }
    return this.findById(id);
  }
}
