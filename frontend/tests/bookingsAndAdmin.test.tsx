import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';

const futureIso = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
const pastIso = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

function seedUser(role: 'user' | 'admin') {
  localStorage.setItem('stagepass_token', 'jwt-token');
  localStorage.setItem(
    'stagepass_user',
    JSON.stringify({
      id: role === 'admin' ? 'a1' : 'u1',
      name: role === 'admin' ? 'StagePass Admin' : 'Alex Mercer',
      email: role === 'admin' ? 'admin@stagepass.dev' : 'alex@stagepass.dev',
      role
    })
  );
}

describe('My Bookings & Admin Console (Frontend TDD)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('lists bookings and allows cancelling only confirmed upcoming bookings', async () => {
    seedUser('user');

    const bookings = [
      {
        id: 'bkg-active',
        userId: 'u1',
        eventId: 'e1',
        tickets: 2,
        unitPrice: 75,
        totalPrice: 150,
        bookedAt: pastIso(1),
        status: 'confirmed',
        cancelledAt: null,
        event: {
          id: 'e1',
          eventCode: 'CONC-1',
          name: 'Upcoming Symphony',
          venue: 'Grand Hall',
          category: 'concert',
          dateTime: futureIso(4),
          ticketPrice: 75,
          seatsAvailable: 40,
          createdAt: pastIso(2),
          updatedAt: pastIso(2)
        }
      },
      {
        id: 'bkg-cancelled',
        userId: 'u1',
        eventId: 'e2',
        tickets: 1,
        unitPrice: 40,
        totalPrice: 40,
        bookedAt: pastIso(2),
        status: 'cancelled',
        cancelledAt: pastIso(1),
        event: {
          id: 'e2',
          eventCode: 'THTR-2',
          name: 'Cancelled Play',
          venue: 'Royal Theatre',
          category: 'theatre',
          dateTime: futureIso(7),
          ticketPrice: 40,
          seatsAvailable: 20,
          createdAt: pastIso(3),
          updatedAt: pastIso(1)
        }
      },
      {
        id: 'bkg-past',
        userId: 'u1',
        eventId: 'e3',
        tickets: 3,
        unitPrice: 25,
        totalPrice: 75,
        bookedAt: pastIso(5),
        status: 'confirmed',
        cancelledAt: null,
        event: {
          id: 'e3',
          eventCode: 'SPRT-3',
          name: 'Finished Match',
          venue: 'Arena',
          category: 'sports',
          dateTime: pastIso(1),
          ticketPrice: 25,
          seatsAvailable: 0,
          createdAt: pastIso(6),
          updatedAt: pastIso(6)
        }
      }
    ];

    const fetchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (url.endsWith('/api/bookings/me')) {
        return Promise.resolve({ ok: true, json: async () => ({ bookings }) });
      }
      if (url.endsWith('/api/bookings/bkg-active/cancel') && init?.method === 'POST') {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            booking: { ...bookings[0], status: 'cancelled', cancelledAt: new Date().toISOString() },
            event: { ...bookings[0].event, seatsAvailable: 42 }
          })
        });
      }
      return Promise.resolve({ ok: true, json: async () => ({ events: [] }) });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/bookings']}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Upcoming Symphony')).toBeInTheDocument();
    });

    const activeRow = screen.getByTestId('booking-card-bkg-active');
    const cancelledRow = screen.getByTestId('booking-card-bkg-cancelled');
    const pastRow = screen.getByTestId('booking-card-bkg-past');

    expect(within(activeRow).getByText('$150.00')).toBeInTheDocument();
    expect(within(activeRow).getByRole('button', { name: /cancel/i })).toBeEnabled();
    expect(within(cancelledRow).queryByRole('button', { name: /cancel/i })).toBeNull();
    expect(within(pastRow).queryByRole('button', { name: /cancel/i })).toBeNull();

    const user = userEvent.setup();
    await user.click(within(activeRow).getByRole('button', { name: /cancel/i }));

    await waitFor(() => {
      expect(within(activeRow).getByText(/cancelled/i)).toBeInTheDocument();
    });
    expect(within(activeRow).queryByRole('button', { name: /cancel/i })).toBeNull();
  });

  it('hides Admin Console from regular users and blocks /admin access', async () => {
    seedUser('user');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ events: [] }) })
    );

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.queryByRole('link', { name: /admin console/i })).toBeNull();
      expect(screen.getByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
    });
  });

  it('allows admin to create, edit, add seats, and delete events', async () => {
    seedUser('admin');
    const initialEvents = [
      {
        id: 'e1',
        eventCode: 'CONF-001',
        name: 'Craft Conf',
        venue: 'Tech Hub',
        category: 'conference',
        dateTime: futureIso(10),
        ticketPrice: 120,
        seatsAvailable: 50,
        createdAt: pastIso(1),
        updatedAt: pastIso(1)
      }
    ];

    const fetchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (url.includes('/api/events') && (!init?.method || init.method === 'GET')) {
        return Promise.resolve({ ok: true, json: async () => ({ events: initialEvents }) });
      }
      if (url.endsWith('/api/events') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        return Promise.resolve({
          ok: true,
          json: async () => ({
            event: {
              id: 'e2',
              ...body,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString()
            }
          })
        });
      }
      if (url.endsWith('/api/events/e1/add-seats') && init?.method === 'POST') {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            event: { ...initialEvents[0], seatsAvailable: 100 }
          })
        });
      }
      if (url.endsWith('/api/events/e1') && init?.method === 'PUT') {
        const body = JSON.parse(String(init.body));
        return Promise.resolve({
          ok: true,
          json: async () => ({
            event: { ...initialEvents[0], ...body }
          })
        });
      }
      if (url.endsWith('/api/events/e1') && init?.method === 'DELETE') {
        return Promise.resolve({
          ok: true,
          json: async () => ({ message: 'Event deleted successfully', id: 'e1' })
        });
      }
      return Promise.resolve({ ok: false, json: async () => ({ error: 'Not found' }) });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Craft Conf')).toBeInTheDocument();
    });

    const user = userEvent.setup();

    // Add seats to existing event
    const row = screen.getByTestId('admin-event-row-e1');
    await user.click(within(row).getByRole('button', { name: /add seats/i }));
    const seatDialog = screen.getByRole('dialog');
    await user.clear(within(seatDialog).getByLabelText(/additional seats/i));
    await user.type(within(seatDialog).getByLabelText(/additional seats/i), '50');
    await user.click(within(seatDialog).getByRole('button', { name: /add seats/i }));

    await waitFor(() => {
      expect(within(row).getByText('100')).toBeInTheDocument();
    });

    // Edit event
    await user.click(within(row).getByRole('button', { name: /edit/i }));
    const editDialog = screen.getByRole('dialog');
    const nameInput = within(editDialog).getByLabelText(/event name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Craft Conf Updated');
    await user.click(within(editDialog).getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(screen.getByText('Craft Conf Updated')).toBeInTheDocument();
    });

    // Create event
    await user.click(screen.getByRole('button', { name: /create event/i }));
    const createDialog = screen.getByRole('dialog');
    await user.type(within(createDialog).getByLabelText(/event code/i), 'ROCK-99');
    await user.type(within(createDialog).getByLabelText(/event name/i), 'Rock Legends');
    await user.type(within(createDialog).getByLabelText(/venue/i), 'Main Arena');
    await user.type(within(createDialog).getByLabelText(/date and time/i), '2027-02-15T19:30');
    await user.clear(within(createDialog).getByLabelText(/ticket price/i));
    await user.type(within(createDialog).getByLabelText(/ticket price/i), '85');
    await user.clear(within(createDialog).getByLabelText(/available seats/i));
    await user.type(within(createDialog).getByLabelText(/available seats/i), '250');
    await user.click(within(createDialog).getByRole('button', { name: /create event/i }));

    await waitFor(() => {
      expect(screen.getByText('Rock Legends')).toBeInTheDocument();
    });

    // Delete first event
    await user.click(within(screen.getByTestId('admin-event-row-e1')).getByRole('button', { name: /delete/i }));
    await waitFor(() => {
      expect(screen.queryByText('Craft Conf Updated')).not.toBeInTheDocument();
    });
  });
});
