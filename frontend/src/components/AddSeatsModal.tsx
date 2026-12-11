import React, { useState } from 'react';
import { PlusCircle } from 'lucide-react';
import { ApiError, eventsApi } from '../api/client';
import { EventItem } from '../types';
import { ModalShell } from './ModalShell';

interface AddSeatsModalProps {
  token: string;
  event: EventItem;
  onClose: () => void;
  onSeatsAdded: (updatedEvent: EventItem, added: number) => void;
}

export function AddSeatsModal({
  token,
  event,
  onClose,
  onSeatsAdded
}: AddSeatsModalProps) {
  const [seatsInput, setSeatsInput] = useState('25');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const parsedSeats = Number(seatsInput);
  const validSeats =
    seatsInput.trim() !== '' && Number.isInteger(parsedSeats) && parsedSeats >= 1
      ? parsedSeats
      : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (validSeats < 1) {
      setError('Please enter a whole number of seats (at least 1)');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await eventsApi.addSeats(token, event.id, validSeats);
      onSeatsAdded(updated, validSeats);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to add seats');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      titleId="add-seats-title"
      title="Add Seats"
      subtitle={`${event.name} (${event.eventCode})`}
      closeLabel="Close seats dialog"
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
        <div>
          <label htmlFor="additional-seats" className="mb-1 block text-xs font-medium text-slate-300">
            Additional Seats
          </label>
          <input
            id="additional-seats"
            type="number"
            required
            min={1}
            step={1}
            value={seatsInput}
            onChange={(e) => {
              setError('');
              setSeatsInput(e.target.value);
            }}
            className="input-field font-mono"
          />
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-xs">
          <span className="text-slate-400">
            Current: <strong className="text-slate-200">{event.seatsAvailable}</strong>
          </span>
          <span className="text-emerald-300">
            After update:{' '}
            <strong>{event.seatsAvailable + validSeats}</strong>
          </span>
        </div>

        <div className="flex items-center justify-end gap-3">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="btn-primary">
            <PlusCircle className="h-4 w-4" />
            <span>{submitting ? 'Updating...' : 'Add Seats'}</span>
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
