import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, RotateCcw, Search, SlidersHorizontal, Ticket } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ApiError, eventsApi } from '../api/client';
import { BookingModal } from '../components/BookingModal';
import { EventCard } from '../components/EventCard';
import { useAuth } from '../context/AuthContext';
import { EventItem, EventSearchFilters } from '../types';
import { formatCurrency } from '../utils/formatters';

const INITIAL_FILTERS: EventSearchFilters = {
  name: '',
  venue: '',
  category: 'all',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
  includePast: false
};

export function DashboardPage() {
  const { token } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [filters, setFilters] = useState<EventSearchFilters>(INITIAL_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [toastMessage, setToastMessage] = useState('');

  const loadUpcoming = useCallback(
    async (includePast = false) => {
      if (!token) return;
      setLoading(true);
      setError('');
      try {
        const list = await eventsApi.listUpcoming(token, includePast);
        setEvents(list);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Failed to load events');
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    void loadUpcoming(false);
  }, [loadUpcoming]);

  const hasActiveSearchCriteria = (f: EventSearchFilters): boolean =>
    Boolean(
      f.name?.trim() ||
        f.venue?.trim() ||
        (f.category && f.category !== 'all') ||
        f.startDate ||
        f.endDate ||
        f.minPrice !== '' ||
        f.maxPrice !== ''
    );

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    if (!hasActiveSearchCriteria(filters)) {
      await loadUpcoming(Boolean(filters.includePast));
      return;
    }

    setLoading(true);
    setError('');
    try {
      const results = await eventsApi.search(token, filters);
      setEvents(results);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Search failed');
    } finally {
      setLoading(false);
    }
  };

  const handleClearFilters = async () => {
    setFilters(INITIAL_FILTERS);
    await loadUpcoming(false);
  };

  const handleToggleIncludePast = async (checked: boolean) => {
    const nextFilters = { ...filters, includePast: checked };
    setFilters(nextFilters);
    if (!token) return;

    if (hasActiveSearchCriteria(nextFilters)) {
      setLoading(true);
      try {
        const results = await eventsApi.search(token, nextFilters);
        setEvents(results);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Failed to update event view');
      } finally {
        setLoading(false);
      }
    } else {
      await loadUpcoming(checked);
    }
  };

  const handleBooked = (updatedEvent: EventItem, tickets: number, totalPrice: number) => {
    setEvents((prev) =>
      prev.map((item) => (item.id === updatedEvent.id ? updatedEvent : item))
    );
    setSelectedEvent(null);
    setToastMessage(
      `Booked ${tickets} ticket${tickets > 1 ? 's' : ''} for ${updatedEvent.name} (${formatCurrency(
        totalPrice
      )}).`
    );
  };

  const totalAvailableSeats = events.reduce((acc, e) => acc + e.seatsAvailable, 0);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <section className="glass-panel relative overflow-hidden p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-indigo-400">
              Live Box Office
            </p>
            <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-white">
              Upcoming Events
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-300">
              Explore live concerts, engineering summits, championship sports, and
              stage theatre. Filter by venue, category, dates, or budget.
            </p>
          </div>

          <div className="flex shrink-0 gap-3">
            <div className="rounded-2xl border border-slate-800 bg-slate-950/70 px-4 py-3 text-center">
              <p className="text-xs text-slate-400">Listed Events</p>
              <p className="font-display text-2xl font-bold text-white">{events.length}</p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-950/70 px-4 py-3 text-center">
              <p className="text-xs text-slate-400">Open Seats</p>
              <p className="font-display text-2xl font-bold text-emerald-300">
                {totalAvailableSeats}
              </p>
            </div>
          </div>
        </div>
      </section>

      {toastMessage && (
        <div
          role="status"
          className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
            <span>{toastMessage}</span>
          </div>
          <Link
            to="/bookings"
            className="inline-flex items-center gap-1.5 font-semibold text-emerald-300 underline-offset-4 hover:underline"
          >
            <Ticket className="h-4 w-4" />
            <span>View My Bookings</span>
          </Link>
        </div>
      )}

      <section className="glass-panel mt-6 p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
            <SlidersHorizontal className="h-4 w-4 text-indigo-400" />
            <span>Search & Filter Events</span>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
            <input
              id="search-include-past"
              type="checkbox"
              checked={Boolean(filters.includePast)}
              onChange={(e) => void handleToggleIncludePast(e.target.checked)}
              className="h-4 w-4 rounded border-slate-700 bg-slate-950 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Include past / started events</span>
          </label>
        </div>

        <form onSubmit={handleSearch} className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="search-name" className="mb-1 block text-xs font-medium text-slate-400">
              Event Name
            </label>
            <input
              id="search-name"
              type="text"
              value={filters.name}
              onChange={(e) => setFilters((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="e.g. Symphony"
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="search-venue" className="mb-1 block text-xs font-medium text-slate-400">
              Venue
            </label>
            <input
              id="search-venue"
              type="text"
              value={filters.venue}
              onChange={(e) => setFilters((prev) => ({ ...prev, venue: e.target.value }))}
              placeholder="e.g. Stadium"
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="search-category" className="mb-1 block text-xs font-medium text-slate-400">
              Category
            </label>
            <select
              id="search-category"
              value={filters.category}
              onChange={(e) => setFilters((prev) => ({ ...prev, category: e.target.value }))}
              className="input-field"
            >
              <option value="all">All Categories</option>
              <option value="concert">Concert</option>
              <option value="conference">Conference</option>
              <option value="sports">Sports</option>
              <option value="theatre">Theatre</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="search-min-price" className="mb-1 block text-xs font-medium text-slate-400">
                Min Price ($)
              </label>
              <input
                id="search-min-price"
                type="number"
                min={0}
                step="0.01"
                value={filters.minPrice}
                onChange={(e) => setFilters((prev) => ({ ...prev, minPrice: e.target.value }))}
                placeholder="0"
                className="input-field"
              />
            </div>
            <div>
              <label htmlFor="search-max-price" className="mb-1 block text-xs font-medium text-slate-400">
                Max Price ($)
              </label>
              <input
                id="search-max-price"
                type="number"
                min={0}
                step="0.01"
                value={filters.maxPrice}
                onChange={(e) => setFilters((prev) => ({ ...prev, maxPrice: e.target.value }))}
                placeholder="500"
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label htmlFor="search-start-date" className="mb-1 block text-xs font-medium text-slate-400">
              Start Date
            </label>
            <input
              id="search-start-date"
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters((prev) => ({ ...prev, startDate: e.target.value }))}
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="search-end-date" className="mb-1 block text-xs font-medium text-slate-400">
              End Date
            </label>
            <input
              id="search-end-date"
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters((prev) => ({ ...prev, endDate: e.target.value }))}
              className="input-field"
            />
          </div>

          <div className="flex items-end gap-2.5 sm:col-span-2">
            <button type="submit" className="btn-primary flex-1">
              <Search className="h-4 w-4" />
              <span>Search Events</span>
            </button>
            <button type="button" onClick={() => void handleClearFilters()} className="btn-secondary">
              <RotateCcw className="h-4 w-4" />
              <span>Clear</span>
            </button>
          </div>
        </form>
      </section>

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="glass-panel h-72 animate-pulse p-5"
              aria-label="Loading events"
            />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="glass-panel mt-8 p-12 text-center">
          <p className="font-display text-lg font-semibold text-white">No matching events found</p>
          <p className="mt-1.5 text-sm text-slate-400">
            Try adjusting your filters or clearing search criteria.
          </p>
        </div>
      ) : (
        <section className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              onBookClick={(evt) => setSelectedEvent(evt)}
            />
          ))}
        </section>
      )}

      {selectedEvent && token && (
        <BookingModal
          event={selectedEvent}
          token={token}
          onClose={() => setSelectedEvent(null)}
          onBooked={handleBooked}
        />
      )}
    </main>
  );
}
