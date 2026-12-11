import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Edit3, Plus, PlusCircle, Trash2 } from 'lucide-react';
import { ApiError, eventsApi } from '../api/client';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { EventFormModal } from '../components/EventFormModal';
import { useAuth } from '../context/AuthContext';
import { EventItem } from '../types';
import {
  formatCurrency,
  formatEventDateTime,
  getCategoryBadgeClass,
  hasEventStarted
} from '../utils/formatters';

export function AdminDashboardPage() {
  const { token } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [seatsModalEvent, setSeatsModalEvent] = useState<EventItem | null>(null);

  const loadAllEvents = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const list = await eventsApi.listUpcoming(token, true);
      setEvents(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load events');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadAllEvents();
  }, [loadAllEvents]);

  const handleSaved = (savedEvent: EventItem, isEdit: boolean) => {
    setEvents((prev) =>
      isEdit
        ? prev.map((e) => (e.id === savedEvent.id ? savedEvent : e))
        : [...prev, savedEvent].sort(
            (a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime()
          )
    );
    setFormOpen(false);
    setEditingEvent(null);
    setToast(
      isEdit
        ? `Updated "${savedEvent.name}" (${savedEvent.eventCode}).`
        : `Created event "${savedEvent.name}" (${savedEvent.eventCode}).`
    );
  };

  const handleSeatsAdded = (updatedEvent: EventItem, added: number) => {
    setEvents((prev) => prev.map((e) => (e.id === updatedEvent.id ? updatedEvent : e)));
    setSeatsModalEvent(null);
    setToast(
      `Added ${added} seats to "${updatedEvent.name}". Available seats: ${updatedEvent.seatsAvailable}.`
    );
  };

  const handleDelete = async (event: EventItem) => {
    if (!token) return;
    setError('');
    setToast('');
    try {
      await eventsApi.remove(token, event.id);
      setEvents((prev) => prev.filter((e) => e.id !== event.id));
      setToast(`Deleted event "${event.name}" (${event.eventCode}).`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete event');
    }
  };

  const upcomingCount = events.filter((e) => !hasEventStarted(e.dateTime)).length;
  const totalSeats = events.reduce((acc, e) => acc + e.seatsAvailable, 0);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-amber-400">
            Admin Operations
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-white">
            Admin Event Console
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Create new events, update venue/pricing details, allocate extra seats, or remove events.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingEvent(null);
            setFormOpen(true);
          }}
          className="btn-primary"
        >
          <Plus className="h-4 w-4" />
          <span>Create Event</span>
        </button>
      </div>

      <section className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="glass-panel p-4">
          <p className="text-xs text-slate-400">Total Events</p>
          <p className="mt-1 font-display text-2xl font-bold text-white">{events.length}</p>
        </div>
        <div className="glass-panel p-4">
          <p className="text-xs text-slate-400">Upcoming Events</p>
          <p className="mt-1 font-display text-2xl font-bold text-indigo-300">
            {upcomingCount}
          </p>
        </div>
        <div className="glass-panel p-4">
          <p className="text-xs text-slate-400">Total Seats Available</p>
          <p className="mt-1 font-display text-2xl font-bold text-emerald-300">
            {totalSeats}
          </p>
        </div>
      </section>

      {toast && (
        <div
          role="status"
          className="mt-6 flex items-center gap-2.5 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        >
          {error}
        </div>
      )}

      <section className="glass-panel mt-6 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-400">Loading events...</div>
        ) : events.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            No events yet. Click &quot;Create Event&quot; to publish your first event.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Code</th>
                  <th className="px-5 py-3.5">Event &amp; Venue</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Date &amp; Time</th>
                  <th className="px-5 py-3.5">Price</th>
                  <th className="px-5 py-3.5">Seats</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {events.map((evt) => (
                  <tr
                    key={evt.id}
                    data-testid={`admin-event-row-${evt.id}`}
                    className="transition hover:bg-slate-800/30"
                  >
                    <td className="px-5 py-4 font-mono text-xs text-slate-300">
                      {evt.eventCode}
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-white">{evt.name}</p>
                      <p className="text-xs text-slate-400">{evt.venue}</p>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${getCategoryBadgeClass(
                          evt.category
                        )}`}
                      >
                        {evt.category}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-300">
                      {formatEventDateTime(evt.dateTime)}
                    </td>
                    <td className="px-5 py-4 font-mono text-slate-200">
                      {formatCurrency(evt.ticketPrice)}
                    </td>
                    <td className="px-5 py-4 font-mono font-semibold text-emerald-300">
                      {evt.seatsAvailable}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setSeatsModalEvent(evt)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/20"
                        >
                          <PlusCircle className="h-3.5 w-3.5" />
                          <span>Add Seats</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEvent(evt);
                            setFormOpen(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1.5 text-xs font-medium text-indigo-200 hover:bg-indigo-500/20"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(evt)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/20"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {formOpen && token && (
        <EventFormModal
          token={token}
          initialEvent={editingEvent}
          onClose={() => {
            setFormOpen(false);
            setEditingEvent(null);
          }}
          onSaved={handleSaved}
        />
      )}

      {seatsModalEvent && token && (
        <AddSeatsModal
          token={token}
          event={seatsModalEvent}
          onClose={() => setSeatsModalEvent(null)}
          onSeatsAdded={handleSeatsAdded}
        />
      )}
    </main>
  );
}
