import { randomUUID } from 'node:crypto';
import { AppDatabase } from '../db/database';
import { IBookingRepository } from '../repositories/bookingRepository';
import { IEventRepository } from '../repositories/eventRepository';
import { BookingRecord, BookingWithEvent, EventRecord } from '../types/domain';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/errors';
import { requirePositiveWholeNumber } from '../utils/validators';

export interface BookTicketsResult {
  booking: BookingRecord;
  event: EventRecord;
}

export class BookingService {
  constructor(
    private readonly db: AppDatabase,
    private readonly eventRepository: IEventRepository,
    private readonly bookingRepository: IBookingRepository
  ) {}

  bookTickets(userId: string, eventId: string, ticketsInput: unknown): BookTicketsResult {
    const tickets = requirePositiveWholeNumber(ticketsInput, 'Tickets');

    return this.db.transaction(() => {
      const event = this.eventRepository.findById(eventId);
      if (!event) {
        throw new NotFoundError('Event not found');
      }

      const now = new Date();
      const nowIso = now.toISOString();
      this.assertEventHasNotStarted(
        event.dateTime,
        now,
        'Cannot book tickets for a past or already started event'
      );

      if (tickets > event.seatsAvailable) {
        throw new ValidationError(
          `Only ${event.seatsAvailable} seats available for this event`
        );
      }

      const updatedEvent = this.eventRepository.decrementSeatsIfAvailable(
        eventId,
        tickets,
        nowIso,
        nowIso
      );
      if (!updatedEvent) {
        throw new ValidationError('Not enough seats available for this booking');
      }

      const totalPrice = Math.round(event.ticketPrice * tickets * 100) / 100;
      const booking = this.bookingRepository.create({
        id: randomUUID(),
        userId,
        eventId,
        tickets,
        unitPrice: event.ticketPrice,
        totalPrice,
        bookedAt: nowIso,
        status: 'confirmed'
      });

      return { booking, event: updatedEvent };
    });
  }

  addSeats(eventId: string, seatsInput: unknown): EventRecord {
    const seats = requirePositiveWholeNumber(seatsInput, 'Seats');

    return this.db.transaction(() => {
      const event = this.eventRepository.findById(eventId);
      if (!event) {
        throw new NotFoundError('Event not found');
      }

      const updated = this.eventRepository.adjustSeats(
        eventId,
        seats,
        new Date().toISOString()
      );
      if (!updated) {
        throw new NotFoundError('Event not found');
      }
      return updated;
    });
  }

  getUserBookings(userId: string): BookingWithEvent[] {
    return this.bookingRepository.findByUserIdWithEvents(userId);
  }

  cancelBooking(userId: string, bookingId: string): BookTicketsResult {
    return this.db.transaction(() => {
      const booking = this.bookingRepository.findById(bookingId);
      if (!booking) {
        throw new NotFoundError('Booking not found');
      }

      if (booking.userId !== userId) {
        throw new ForbiddenError('Only the user who made this booking can cancel it');
      }

      if (booking.status === 'cancelled') {
        throw new ValidationError('Booking has already been cancelled');
      }

      const event = this.eventRepository.findById(booking.eventId);
      if (!event) {
        throw new NotFoundError('Associated event not found');
      }

      const now = new Date();
      const nowIso = now.toISOString();
      this.assertEventHasNotStarted(
        event.dateTime,
        now,
        'Cannot cancel a booking after the event has started'
      );

      const cancelledBooking = this.bookingRepository.markCancelled(bookingId, nowIso);
      if (!cancelledBooking) {
        throw new ValidationError('Booking has already been cancelled');
      }

      const updatedEvent = this.eventRepository.adjustSeats(
        event.id,
        booking.tickets,
        nowIso
      );
      if (!updatedEvent) {
        throw new NotFoundError('Associated event not found');
      }

      return { booking: cancelledBooking, event: updatedEvent };
    });
  }

  private assertEventHasNotStarted(
    eventDateTime: string,
    referenceNow: Date,
    message: string
  ): void {
    if (new Date(eventDateTime).getTime() <= referenceNow.getTime()) {
      throw new ValidationError(message);
    }
  }
}
