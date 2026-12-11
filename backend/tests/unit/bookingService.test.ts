import { describe, expect, it } from 'vitest';
import { AppDatabase } from '../../src/db/database';
import {
  CreateBookingParams,
  IBookingRepository
} from '../../src/repositories/bookingRepository';
import {
  CreateEventParams,
  EventSearchCriteria,
  IEventRepository,
  UpdateEventParams
} from '../../src/repositories/eventRepository';
import { BookingService } from '../../src/services/bookingService';
import { BookingRecord, BookingWithEvent, EventRecord } from '../../src/types/domain';
import { NotFoundError, ValidationError } from '../../src/utils/errors';

function makeMocks(initialEvents: EventRecord[] = [], initialBookings: BookingRecord[] = []) {
  const events = [...initialEvents];
  const bookings = [...initialBookings];

  const db = {
    transaction<T>(fn: () => T): T {
      return fn();
    }
  } as unknown as AppDatabase;

  const eventRepo: IEventRepository = {
    create: (params: CreateEventParams) => {
      const evt = { ...params };
      events.push(evt);
      return evt;
    },
    findById: (id: string) => events.find((e) => e.id === id) ?? null,
    findByEventCode: (code: string) =>
      events.find((e) => e.eventCode.toLowerCase() === code.toLowerCase()) ?? null,
    findUpcoming: () => events,
    findAll: () => events,
    search: (_c: EventSearchCriteria) => events,
    update: (id: string, p: UpdateEventParams) => {
      const idx = events.findIndex((e) => e.id === id);
      if (idx === -1) return null;
      events[idx] = { ...events[idx], ...p };
      return events[idx];
    },
    decrementSeatsIfAvailable: (id: string, tickets: number) => {
      const evt = events.find((e) => e.id === id);
      if (!evt || evt.seatsAvailable < tickets) return null;
      evt.seatsAvailable -= tickets;
      return evt;
    },
    adjustSeats: (id: string, delta: number) => {
      const evt = events.find((e) => e.id === id);
      if (!evt) return null;
      evt.seatsAvailable += delta;
      return evt;
    },
    delete: () => true
  };

  const bookingRepo: IBookingRepository = {
    create: (params: CreateBookingParams) => {
      const b: BookingRecord = { ...params, cancelledAt: null };
      bookings.push(b);
      return b;
    },
    findById: (id: string) => bookings.find((b) => b.id === id) ?? null,
    findByUserIdWithEvents: (userId: string): BookingWithEvent[] =>
      bookings
        .filter((b) => b.userId === userId)
        .map((b) => ({
          ...b,
          event: events.find((e) => e.id === b.eventId)!
        })),
    markCancelled: (id: string, cancelledAt: string) => {
      const b = bookings.find((item) => item.id === id && item.status === 'confirmed');
      if (!b) return null;
      b.status = 'cancelled';
      b.cancelledAt = cancelledAt;
      return b;
    }
  };

  return { service: new BookingService(db, eventRepo, bookingRepo), events, bookings };
}

describe('BookingService (Unit)', () => {
  it('throws NotFoundError for missing event or booking', () => {
    const { service } = makeMocks();

    expect(() => service.bookTickets('u1', 'missing-evt', 1)).toThrow(NotFoundError);
    expect(() => service.addSeats('missing-evt', 10)).toThrow(NotFoundError);
    expect(() => service.cancelBooking('u1', 'missing-bkg')).toThrow(NotFoundError);
  });

  it('rounds decimal ticket totals accurately without floating-point drift', () => {
    const future = new Date(Date.now() + 86400000).toISOString();
    const { service } = makeMocks([
      {
        id: 'e1',
        eventCode: 'PRICE-1',
        name: 'Precision Gala',
        venue: 'Hall A',
        category: 'concert',
        dateTime: future,
        ticketPrice: 19.99,
        seatsAvailable: 10,
        createdAt: future,
        updatedAt: future
      }
    ]);

    const { booking } = service.bookTickets('u1', 'e1', 3);
    expect(booking.totalPrice).toBe(59.97);
  });

  it('rejects non-integer or non-positive ticket and seat counts', () => {
    const { service } = makeMocks();

    expect(() => service.bookTickets('u1', 'e1', 0)).toThrow(ValidationError);
    expect(() => service.bookTickets('u1', 'e1', 2.5)).toThrow(ValidationError);
    expect(() => service.addSeats('e1', -3)).toThrow(ValidationError);
  });
});
