import React, { useState } from 'react';
import { ApiError, EventPayload, eventsApi } from '../api/client';
import { EventItem } from '../types';
import { toDateTimeLocalValue } from '../utils/formatters';
import { ModalShell } from './ModalShell';

interface EventFormModalProps {
  token: string;
  initialEvent: EventItem | null;
  onClose: () => void;
  onSaved: (event: EventItem, isEdit: boolean) => void;
}

export function EventFormModal({
  token,
  initialEvent,
  onClose,
  onSaved
}: EventFormModalProps) {
  const isEdit = Boolean(initialEvent);

  const [eventCode, setEventCode] = useState(initialEvent?.eventCode ?? '');
  const [name, setName] = useState(initialEvent?.name ?? '');
  const [venue, setVenue] = useState(initialEvent?.venue ?? '');
  const [category, setCategory] = useState(initialEvent?.category ?? 'concert');
  const [dateTime, setDateTime] = useState(
    initialEvent ? toDateTimeLocalValue(initialEvent.dateTime) : ''
  );
  const [ticketPrice, setTicketPrice] = useState(
    initialEvent ? String(initialEvent.ticketPrice) : '50'
  );
  const [seatsAvailable, setSeatsAvailable] = useState(
    initialEvent ? String(initialEvent.seatsAvailable) : '100'
  );
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const parsedDate = new Date(dateTime);
    if (!dateTime || Number.isNaN(parsedDate.getTime())) {
      setError('Please enter a valid event date and time');
      return;
    }

    const price = Number(ticketPrice);
    const seats = Number(seatsAvailable);

    if (!Number.isFinite(price) || price < 0) {
      setError('Ticket price must be a non-negative number');
      return;
    }
    if (!Number.isInteger(seats) || seats < 0) {
      setError('Available seats must be a non-negative whole number');
      return;
    }

    const payload: EventPayload = {
      eventCode: eventCode.trim(),
      name: name.trim(),
      venue: venue.trim(),
      category,
      dateTime: parsedDate.toISOString(),
      ticketPrice: price,
      seatsAvailable: seats
    };

    setSubmitting(true);
    try {
      const saved = initialEvent
        ? await eventsApi.update(token, initialEvent.id, payload)
        : await eventsApi.create(token, payload);
      onSaved(saved, isEdit);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save event');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      titleId="event-form-title"
      title={isEdit ? 'Edit Event' : 'Create New Event'}
      maxWidthClass="max-w-lg"
      closeLabel="Close event dialog"
      onClose={onClose}
    >
      {error && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="event-code" className="mb-1 block text-xs font-medium text-slate-300">
              Event Code
            </label>
            <input
              id="event-code"
              type="text"
              required
              value={eventCode}
              onChange={(e) => setEventCode(e.target.value)}
              placeholder="CONC-2026-010"
              className="input-field font-mono"
            />
          </div>

          <div>
            <label htmlFor="event-category" className="mb-1 block text-xs font-medium text-slate-300">
              Category
            </label>
            <select
              id="event-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="input-field"
            >
              <option value="concert">Concert</option>
              <option value="conference">Conference</option>
              <option value="sports">Sports</option>
              <option value="theatre">Theatre</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="event-name" className="mb-1 block text-xs font-medium text-slate-300">
            Event Name
          </label>
          <input
            id="event-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Electric Horizons Tour"
            className="input-field"
          />
        </div>

        <div>
          <label htmlFor="event-venue" className="mb-1 block text-xs font-medium text-slate-300">
            Venue
          </label>
          <input
            id="event-venue"
            type="text"
            required
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            placeholder="e.g. National Convention Arena"
            className="input-field"
          />
        </div>

        <div>
          <label htmlFor="event-datetime" className="mb-1 block text-xs font-medium text-slate-300">
            Date and Time
          </label>
          <input
            id="event-datetime"
            type="datetime-local"
            required
            value={dateTime}
            onChange={(e) => setDateTime(e.target.value)}
            className="input-field"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="event-price" className="mb-1 block text-xs font-medium text-slate-300">
              Ticket Price ($)
            </label>
            <input
              id="event-price"
              type="number"
              required
              min={0}
              step="0.01"
              value={ticketPrice}
              onChange={(e) => setTicketPrice(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label htmlFor="event-seats" className="mb-1 block text-xs font-medium text-slate-300">
              Available Seats
            </label>
            <input
              id="event-seats"
              type="number"
              required
              min={0}
              step={1}
              value={seatsAvailable}
              onChange={(e) => setSeatsAvailable(e.target.value)}
              className="input-field"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Event'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
