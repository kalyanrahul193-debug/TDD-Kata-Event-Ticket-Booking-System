import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, MapPin, Ticket, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ApiError, bookingsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { BookingItem } from '../types';
import {
  formatCurrency,
  formatEventDateTime,
  getCategoryBadgeClass,
  hasEventStarted
} from '../utils/formatters';

export function MyBookingsPage() {
  const { token } = useAuth();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  const loadBookings = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const list = await bookingsApi.listMine(token);
      setBookings(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load bookings');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const handleCancel = async (booking: BookingItem) => {
    if (!token) return;
    setCancellingId(booking.id);
    setError('');
    setToast('');
    try {
      const result = await bookingsApi.cancel(token, booking.id);
      setBookings((prev) =>
        prev.map((item) =>
          item.id === booking.id
            ? { ...item, ...result.booking, event: result.event }
            : item
        )
      );
      setToast(
        `Cancelled booking for ${booking.event.name}. ${booking.tickets} seat${
          booking.tickets > 1 ? 's' : ''
        } returned to availability.`
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to cancel booking');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-indigo-400">
            Ticket Wallet
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-white">
            My Bookings
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            View your confirmed reservations and cancel upcoming bookings before event start.
          </p>
        </div>

        <Link to="/" className="btn-secondary">
          <Ticket className="h-4 w-4" />
          <span>Browse Events</span>
        </Link>
      </div>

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

      {loading ? (
        <div className="mt-8 space-y-4">
          {[1, 2].map((item) => (
            <div key={item} className="glass-panel h-36 animate-pulse p-5" />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="glass-panel mt-8 p-12 text-center">
          <Ticket className="mx-auto h-10 w-10 text-slate-500" />
          <p className="mt-3 font-display text-lg font-semibold text-white">
            No bookings yet
          </p>
          <p className="mt-1 text-sm text-slate-400">
            Reserve tickets from Upcoming Events and they will appear here.
          </p>
          <Link to="/" className="btn-primary mt-5 inline-flex">
            Explore Upcoming Events
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {bookings.map((booking) => {
            const started = hasEventStarted(booking.event.dateTime);
            const canCancel = booking.status === 'confirmed' && !started;

            return (
              <article
                key={booking.id}
                data-testid={`booking-card-${booking.id}`}
                className="glass-panel flex flex-col justify-between gap-5 p-5 sm:flex-row sm:items-center"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${getCategoryBadgeClass(
                        booking.event.category
                      )}`}
                    >
                      {booking.event.category}
                    </span>
                    <span className="rounded-md border border-slate-700 bg-slate-950/70 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                      {booking.event.eventCode}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        booking.status === 'confirmed'
                          ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                          : 'border-rose-500/30 bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      {booking.status}
                    </span>
                  </div>

                  <h2 className="font-display text-lg font-bold text-white">
                    {booking.event.name}
                  </h2>

                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-indigo-400" />
                      {booking.event.venue}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarClock className="h-3.5 w-3.5 text-indigo-400" />
                      {formatEventDateTime(booking.event.dateTime)}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-500">
                    Booked on {formatEventDateTime(booking.bookedAt)}
                  </p>
                </div>

                <div className="flex flex-col items-start gap-3 border-t border-slate-800 pt-4 sm:items-end sm:border-t-0 sm:pt-0">
                  <div className="sm:text-right">
                    <p className="text-xs text-slate-400">
                      {booking.tickets} ticket{booking.tickets > 1 ? 's' : ''} ×{' '}
                      {formatCurrency(booking.unitPrice)}
                    </p>
                    <p className="font-display text-2xl font-bold text-white">
                      {formatCurrency(booking.totalPrice)}
                    </p>
                  </div>

                  {canCancel ? (
                    <button
                      type="button"
                      disabled={cancellingId === booking.id}
                      onClick={() => void handleCancel(booking)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-50"
                    >
                      <XCircle className="h-4 w-4" />
                      <span>
                        {cancellingId === booking.id ? 'Cancelling...' : 'Cancel Booking'}
                      </span>
                    </button>
                  ) : (
                    <span className="text-xs font-medium text-slate-500">
                      {booking.status === 'cancelled'
                        ? 'Seats returned to availability'
                        : 'Event already started'}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
