import { CalendarClock, MapPin, Ticket, Users } from 'lucide-react';
import { EventItem } from '../types';
import {
  formatCurrency,
  formatEventDateTime,
  getCategoryBadgeClass,
  hasEventStarted
} from '../utils/formatters';

interface EventCardProps {
  event: EventItem;
  onBookClick: (event: EventItem) => void;
}

export function EventCard({ event, onBookClick }: EventCardProps) {
  const started = hasEventStarted(event.dateTime);
  const soldOut = event.seatsAvailable <= 0;
  const bookingDisabled = started || soldOut;

  let statusLabel = 'Available';
  let statusClasses = 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300';
  if (started) {
    statusLabel = 'Already Started';
    statusClasses = 'border-slate-600 bg-slate-800 text-slate-300';
  } else if (soldOut) {
    statusLabel = 'Sold Out';
    statusClasses = 'border-rose-500/30 bg-rose-500/15 text-rose-300';
  } else if (event.seatsAvailable <= 15) {
    statusLabel = 'Filling Fast';
    statusClasses = 'border-amber-500/30 bg-amber-500/15 text-amber-300';
  }

  return (
    <article
      data-testid={`event-card-${event.id}`}
      className="glass-panel group flex flex-col justify-between p-5 transition duration-200 hover:border-indigo-500/40 hover:shadow-indigo-950/30"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${getCategoryBadgeClass(
              event.category
            )}`}
          >
            {event.category}
          </span>
          <span className="rounded-md border border-slate-700/80 bg-slate-950/70 px-2 py-0.5 font-mono text-[11px] text-slate-300">
            {event.eventCode}
          </span>
        </div>

        <h3 className="mt-3.5 font-display text-lg font-bold tracking-tight text-white group-hover:text-indigo-200">
          {event.name}
        </h3>

        <div className="mt-3 space-y-2 text-sm text-slate-300">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
            <span>{event.venue}</span>
          </div>
          <div className="flex items-start gap-2">
            <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
            <span>{formatEventDateTime(event.dateTime)}</span>
          </div>
        </div>
      </div>

      <div className="mt-5 border-t border-slate-800/80 pt-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Ticket Price
            </p>
            <p className="font-display text-xl font-bold text-white">
              {formatCurrency(event.ticketPrice)}
            </p>
          </div>

          <div className="text-right">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusClasses}`}
            >
              {statusLabel}
            </span>
            <p className="mt-1 flex items-center justify-end gap-1 text-xs text-slate-400">
              <Users className="h-3.5 w-3.5" />
              <span>
                {event.seatsAvailable > 0
                  ? `${event.seatsAvailable} seats left`
                  : '0 seats left'}
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={bookingDisabled}
          onClick={() => onBookClick(event)}
          className="btn-primary mt-4 w-full"
        >
          <Ticket className="h-4 w-4" />
          <span>
            {started ? 'Already Started' : soldOut ? 'Sold Out' : 'Book Tickets'}
          </span>
        </button>
      </div>
    </article>
  );
}
