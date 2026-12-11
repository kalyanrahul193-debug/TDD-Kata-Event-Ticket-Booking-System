import { randomUUID } from 'node:crypto';
import {
  EventSearchCriteria,
  IEventRepository,
  UpdateEventParams
} from '../repositories/eventRepository';
import { EventRecord } from '../types/domain';
import { ConflictError, NotFoundError, ValidationError } from '../utils/errors';
import {
  requireIsoDateTime,
  requireNonEmptyString,
  requireNonNegativeNumber,
  requireNonNegativeWholeNumber
} from '../utils/validators';

export interface CreateEventInput {
  eventCode?: unknown;
  name?: unknown;
  venue?: unknown;
  category?: unknown;
  dateTime?: unknown;
  ticketPrice?: unknown;
  seatsAvailable?: unknown;
}

export interface UpdateEventInput {
  eventCode?: unknown;
  name?: unknown;
  venue?: unknown;
  category?: unknown;
  dateTime?: unknown;
  ticketPrice?: unknown;
  seatsAvailable?: unknown;
}

export interface SearchEventQuery {
  name?: unknown;
  venue?: unknown;
  category?: unknown;
  q?: unknown;
  startDate?: unknown;
  endDate?: unknown;
  minPrice?: unknown;
  maxPrice?: unknown;
  includePast?: unknown;
}

export class EventService {
  constructor(private readonly eventRepository: IEventRepository) {}

  createEvent(input: CreateEventInput): EventRecord {
    const eventCode = requireNonEmptyString(input.eventCode, 'Event code');
    const name = requireNonEmptyString(input.name, 'Event name');
    const venue = requireNonEmptyString(input.venue, 'Venue');
    const category = requireNonEmptyString(input.category, 'Category').toLowerCase();
    const dateTime = requireIsoDateTime(input.dateTime, 'Date and time');
    const ticketPrice = requireNonNegativeNumber(input.ticketPrice, 'Ticket price');
    const seatsAvailable = requireNonNegativeWholeNumber(
      input.seatsAvailable,
      'Seats available'
    );

    const existing = this.eventRepository.findByEventCode(eventCode);
    if (existing) {
      throw new ConflictError(`An event with event code '${eventCode}' already exists`);
    }

    const now = new Date().toISOString();
    return this.eventRepository.create({
      id: randomUUID(),
      eventCode,
      name,
      venue,
      category,
      dateTime,
      ticketPrice,
      seatsAvailable,
      createdAt: now,
      updatedAt: now
    });
  }

  listEvents(includePast = false): EventRecord[] {
    if (includePast) {
      return this.eventRepository.findAll();
    }
    return this.eventRepository.findUpcoming(new Date().toISOString());
  }

  searchEvents(query: SearchEventQuery): EventRecord[] {
    const criteria: EventSearchCriteria = {};

    const name = optionalTrimmedString(query.name);
    if (name) criteria.name = name;

    const venue = optionalTrimmedString(query.venue);
    if (venue) criteria.venue = venue;

    const category = optionalTrimmedString(query.category);
    if (category && category.toLowerCase() !== 'all') {
      criteria.category = category.toLowerCase();
    }

    const q = optionalTrimmedString(query.q);
    if (q) criteria.q = q;

    const startDateRaw = optionalTrimmedString(query.startDate);
    if (startDateRaw) {
      criteria.startDate = parseBoundaryDate(startDateRaw, 'start');
    }

    const endDateRaw = optionalTrimmedString(query.endDate);
    if (endDateRaw) {
      criteria.endDate = parseBoundaryDate(endDateRaw, 'end');
    }

    if (criteria.startDate && criteria.endDate && criteria.startDate > criteria.endDate) {
      throw new ValidationError('startDate must be earlier than or equal to endDate');
    }

    const minPrice = parseOptionalNonNegativePrice(query.minPrice, 'minPrice');
    if (minPrice !== undefined) criteria.minPrice = minPrice;

    const maxPrice = parseOptionalNonNegativePrice(query.maxPrice, 'maxPrice');
    if (maxPrice !== undefined) criteria.maxPrice = maxPrice;

    if (
      criteria.minPrice !== undefined &&
      criteria.maxPrice !== undefined &&
      criteria.minPrice > criteria.maxPrice
    ) {
      throw new ValidationError('minPrice must be less than or equal to maxPrice');
    }

    const includePast = query.includePast === 'true' || query.includePast === true;
    if (!includePast && !criteria.startDate) {
      criteria.afterDateTime = new Date().toISOString();
    }

    return this.eventRepository.search(criteria);
  }

  updateEvent(id: string, input: UpdateEventInput): EventRecord {
    const existing = this.eventRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    const updates: UpdateEventParams = {
      updatedAt: new Date().toISOString()
    };

    if (input.eventCode !== undefined) {
      const nextCode = requireNonEmptyString(input.eventCode, 'Event code');
      const codeOwner = this.eventRepository.findByEventCode(nextCode);
      if (codeOwner && codeOwner.id !== id) {
        throw new ConflictError(`An event with event code '${nextCode}' already exists`);
      }
      updates.eventCode = nextCode;
    }

    if (input.name !== undefined) {
      updates.name = requireNonEmptyString(input.name, 'Event name');
    }
    if (input.venue !== undefined) {
      updates.venue = requireNonEmptyString(input.venue, 'Venue');
    }
    if (input.category !== undefined) {
      updates.category = requireNonEmptyString(input.category, 'Category').toLowerCase();
    }
    if (input.dateTime !== undefined) {
      updates.dateTime = requireIsoDateTime(input.dateTime, 'Date and time');
    }
    if (input.ticketPrice !== undefined) {
      updates.ticketPrice = requireNonNegativeNumber(input.ticketPrice, 'Ticket price');
    }
    if (input.seatsAvailable !== undefined) {
      updates.seatsAvailable = requireNonNegativeWholeNumber(
        input.seatsAvailable,
        'Seats available'
      );
    }

    const updated = this.eventRepository.update(id, updates);
    if (!updated) {
      throw new NotFoundError('Event not found');
    }
    return updated;
  }

  deleteEvent(id: string): void {
    const deleted = this.eventRepository.delete(id);
    if (!deleted) {
      throw new NotFoundError('Event not found');
    }
  }
}

function optionalTrimmedString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function parseBoundaryDate(raw: string, boundary: 'start' | 'end'): string {
  // Expand YYYY-MM-DD date picker inputs to inclusive UTC day boundaries
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(raw);
  const candidate = dateOnly
    ? boundary === 'start'
      ? `${raw}T00:00:00.000Z`
      : `${raw}T23:59:59.999Z`
    : raw;

  const parsed = new Date(candidate);
  if (Number.isNaN(parsed.getTime())) {
    throw new ValidationError(`Invalid ${boundary}Date filter value`);
  }
  return parsed.toISOString();
}

function parseOptionalNonNegativePrice(
  value: unknown,
  fieldName: string
): number | undefined {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) {
    throw new ValidationError(`${fieldName} must be a non-negative number`);
  }
  return numeric;
}
