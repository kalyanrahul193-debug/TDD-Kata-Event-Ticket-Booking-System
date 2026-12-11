import { describe, expect, it, vi } from 'vitest';
import {
  CreateEventParams,
  EventSearchCriteria,
  IEventRepository,
  UpdateEventParams
} from '../../src/repositories/eventRepository';
import { EventService } from '../../src/services/eventService';
import { EventRecord } from '../../src/types/domain';
import { NotFoundError, ValidationError } from '../../src/utils/errors';

function makeEventRepo(): IEventRepository {
  const events: EventRecord[] = [];
  return {
    create: (params: CreateEventParams) => {
      const evt: EventRecord = { ...params };
      events.push(evt);
      return evt;
    },
    findById: (id: string) => events.find((e) => e.id === id) ?? null,
    findByEventCode: (code: string) =>
      events.find((e) => e.eventCode.toLowerCase() === code.trim().toLowerCase()) ?? null,
    findUpcoming: (nowIso: string) => events.filter((e) => e.dateTime > nowIso),
    findAll: () => [...events],
    search: (_criteria: EventSearchCriteria) => [...events],
    update: (id: string, params: UpdateEventParams) => {
      const idx = events.findIndex((e) => e.id === id);
      if (idx === -1) return null;
      events[idx] = { ...events[idx], ...params };
      return events[idx];
    },
    delete: (id: string) => {
      const idx = events.findIndex((e) => e.id === id);
      if (idx === -1) return false;
      events.splice(idx, 1);
      return true;
    }
  };
}

describe('EventService (Unit)', () => {
  it('expands YYYY-MM-DD search dates to inclusive UTC day bounds and ignores category=all', () => {
    const repo = makeEventRepo();
    const searchSpy = vi.spyOn(repo, 'search');
    const service = new EventService(repo);

    service.searchEvents({
      category: 'all',
      startDate: '2026-12-20',
      endDate: '2026-12-25',
      q: 'Arena'
    });

    expect(searchSpy).toHaveBeenCalledWith({
      startDate: '2026-12-20T00:00:00.000Z',
      endDate: '2026-12-25T23:59:59.999Z',
      q: 'Arena'
    });
  });

  it('rejects inverted date range in searchEvents', () => {
    const service = new EventService(makeEventRepo());

    expect(() =>
      service.searchEvents({
        startDate: '2026-12-25',
        endDate: '2026-12-20'
      })
    ).toThrow(ValidationError);
  });

  it('throws NotFoundError when updating or deleting non-existent events', () => {
    const service = new EventService(makeEventRepo());

    expect(() => service.updateEvent('missing-id', { name: 'Updated' })).toThrow(
      NotFoundError
    );
    expect(() => service.deleteEvent('missing-id')).toThrow(NotFoundError);
  });

  it('normalizes category to lowercase and rounds ticketPrice to two decimals', () => {
    const service = new EventService(makeEventRepo());
    const created = service.createEvent({
      eventCode: 'EVT-99',
      name: 'Indie Night',
      venue: 'Club Echo',
      category: 'CONCERT',
      dateTime: '2027-01-10T20:00:00Z',
      ticketPrice: 49.996,
      seatsAvailable: 80
    });

    expect(created.category).toBe('concert');
    expect(created.ticketPrice).toBe(50);
  });
});
