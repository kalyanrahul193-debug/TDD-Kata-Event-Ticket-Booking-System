import React, { useState } from 'react';
import { Minus, Plus, Ticket, X } from 'lucide-react';
import { ApiError, eventsApi } from '../api/client';
import { EventItem } from '../types';
import { formatCurrency, formatEventDateTime } from '../utils/formatters';

interface BookingModalProps {
  event: EventItem;
  token: string;
  onClose: () => void;
  onBooked: (updatedEvent: EventItem, tickets: number, totalPrice: number) => void;
}

export function BookingModal({ event, token, onClose, onBooked }: BookingModalProps) {
  const [ticketsInput, setTicketsInput] = useState<string>('1');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const parsedTickets = Number(ticketsInput);
  const validWholeTickets =
    ticketsInput.trim() !== '' && Number.isInteger(parsedTickets) && parsedTickets >= 1
      ? parsedTickets
      : 0;
  const total = Math.round(event.ticketPrice * validWholeTickets * 100) / 100;

  const stepTickets = (delta: number) => {
    setError('');
    const current = validWholeTickets > 0 ? validWholeTickets : 1;
    const next = Math.max(1, Math.min(event.seatsAvailable, current + delta));
    setTicketsInput(String(next));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (validWholeTickets < 1) {
      setError('Please enter a whole number of tickets (at least 1)');
      return;
    }
    if (validWholeTickets > event.seatsAvailable) {
      setError(`Only ${event.seatsAvailable} seats are currently available`);
      return;
    }

    setSubmitting(true);
    try {
      const result = await eventsApi.bookTickets(token, event.id, validWholeTickets);
      onBooked(result.event, result.booking.tickets, result.booking.totalPrice);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not complete booking');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="glass-panel w-full max-w-md p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="rounded-md border border-indigo-500/30 bg-indigo-500/15 px-2 py-0.5 font-mono text-xs text-indigo-300">
              {event.eventCode}
            </span>
            <h2
              id="booking-modal-title"
              className="mt-2 font-display text-xl font-bold text-white"
            >
              Book Tickets
            </h2>
            <p className="mt-0.5 text-sm text-slate-300">{event.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 text-xs text-slate-300">
          <p>{event.venue}</p>
          <p className="mt-1 text-slate-400">{formatEventDateTime(event.dateTime)}</p>
          <div className="mt-2.5 flex items-center justify-between border-t border-slate-800 pt-2.5">
            <span>Unit Price: {formatCurrency(event.ticketPrice)}</span>
            <span className="font-semibold text-emerald-300">
              {event.seatsAvailable} seats available
            </span>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="booking-tickets"
              className="mb-1.5 block text-sm font-medium text-slate-300"
            >
              Number of Tickets
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Decrease tickets"
                onClick={() => stepTickets(-1)}
                className="btn-secondary px-3 py-2.5"
              >
                <Minus className="h-4 w-4" />
              </button>
              <input
                id="booking-tickets"
                type="number"
                min={1}
                max={event.seatsAvailable}
                step={1}
                value={ticketsInput}
                onChange={(e) => {
                  setError('');
                  setTicketsInput(e.target.value);
                }}
                className="input-field text-center font-mono text-base font-semibold"
              />
              <button
                type="button"
                aria-label="Increase tickets"
                onClick={() => stepTickets(1)}
                className="btn-secondary px-3 py-2.5"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-indigo-500/25 bg-indigo-500/10 px-4 py-3">
            <span className="text-sm font-medium text-slate-200">Total Price</span>
            <span className="font-display text-xl font-bold text-white">
              {formatCurrency(total)}
            </span>
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              <Ticket className="h-4 w-4" />
              <span>{submitting ? 'Booking...' : 'Confirm Booking'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
