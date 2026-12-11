import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';

const futureIso = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
const pastIso = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

const SAMPLE_EVENTS = [
  {
    id: 'evt-1',
    eventCode: 'CONC-100',
    name: 'Neon Horizon Live',
    venue: 'Symphony Hall',
    category: 'concert',
    dateTime: futureIso(5),
    ticketPrice: 50,
    seatsAvailable: 12,
    createdAt: futureIso(-1),
    updatedAt: futureIso(-1)
  },
  {
    id: 'evt-2',
    eventCode: 'SOLD-200',
    name: 'Sold Out Comedy',
    venue: 'Club Central',
    category: 'theatre',
    dateTime: futureIso(8),
    ticketPrice: 30,
    seatsAvailable: 0,
    createdAt: futureIso(-1),
    updatedAt: futureIso(-1)
  },
  {
    id: 'evt-3',
    eventCode: 'PAST-300',
    name: 'Started Hackathon',
    venue: 'Tech Park',
    category: 'conference',
    dateTime: pastIso(1),
    ticketPrice: 20,
    seatsAvailable: 40,
    createdAt: futureIso(-2),
    updatedAt: futureIso(-2)
  }
];

function seedAuthenticatedUser(role: 'user' | 'admin' = 'user') {
  localStorage.setItem('stagepass_token', 'jwt-demo-token');
  localStorage.setItem(
    'stagepass_user',
    JSON.stringify({ id: 'u1', name: 'Alex Mercer', email: 'alex@stagepass.dev', role })
  );
}

describe('Events Dashboard, Search & Booking Modal (Frontend TDD)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    seedAuthenticatedUser('user');
  });

  it('displays events and disables Book button for sold out or already started events', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ events: SAMPLE_EVENTS })
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Neon Horizon Live')).toBeInTheDocument();
    });

    const availableCard = screen.getByTestId('event-card-evt-1');
    const soldOutCard = screen.getByTestId('event-card-evt-2');
    const startedCard = screen.getByTestId('event-card-evt-3');

    expect(within(availableCard).getByRole('button', { name: /book/i })).toBeEnabled();
    expect(within(soldOutCard).getByRole('button', { name: /sold out|book/i })).toBeDisabled();
    expect(within(startedCard).getByRole('button', { name: /started|book/i })).toBeDisabled();
  });

  it('filters events using search criteria and clears filters', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes('/api/events/search')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ events: [SAMPLE_EVENTS[0]] })
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({ events: [SAMPLE_EVENTS[0], SAMPLE_EVENTS[1]] })
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Neon Horizon Live')).toBeInTheDocument();
    });

    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/event name/i), 'Neon');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.click(screen.getByRole('button', { name: /search events/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/api/events/search?name=Neon&category=concert'),
        expect.anything()
      );
    });
    expect(screen.queryByText('Sold Out Comedy')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /clear/i }));
    await waitFor(() => {
      expect(screen.getByText('Sold Out Comedy')).toBeInTheDocument();
    });
  });

  it('opens booking modal, submits selected ticket count, and updates remaining seats', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (url.endsWith('/api/events/evt-1/book') && init?.method === 'POST') {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            booking: {
              id: 'bkg-1',
              userId: 'u1',
              eventId: 'evt-1',
              tickets: 2,
              unitPrice: 50,
              totalPrice: 100,
              bookedAt: new Date().toISOString(),
              status: 'confirmed',
              cancelledAt: null
            },
            event: { ...SAMPLE_EVENTS[0], seatsAvailable: 10 }
          })
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({ events: [SAMPLE_EVENTS[0]] })
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Neon Horizon Live')).toBeInTheDocument();
    });

    const user = userEvent.setup();
    const card = screen.getByTestId('event-card-evt-1');
    await user.click(within(card).getByRole('button', { name: /book/i }));

    const dialog = screen.getByRole('dialog');
    const qtyInput = within(dialog).getByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '2');

    expect(within(dialog).getByText('$100.00')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(within(card).getByText(/10 seats left/i)).toBeInTheDocument();
    });
  });
});
