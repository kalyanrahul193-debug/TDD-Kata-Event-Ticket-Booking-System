import { AuthResponse, BookingItem, EventItem, EventSearchFilters } from '../types';

const API_BASE = import.meta.env.VITE_API_URL || '';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {})
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(
      typeof data.error === 'string' ? data.error : 'Request failed',
      response.status
    );
  }

  return data as T;
}

export interface EventPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export const authApi = {
  login(email: string, password: string): Promise<AuthResponse> {
    return apiRequest<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
  },
  register(name: string, email: string, password: string): Promise<AuthResponse> {
    return apiRequest<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password })
    });
  }
};

export const eventsApi = {
  async listUpcoming(token: string, includePast = false): Promise<EventItem[]> {
    const query = includePast ? '?includePast=true' : '';
    const data = await apiRequest<{ events: EventItem[] }>(
      `/api/events${query}`,
      { method: 'GET' },
      token
    );
    return data.events;
  },

  async search(token: string, filters: EventSearchFilters): Promise<EventItem[]> {
    const params = new URLSearchParams();
    if (filters.name?.trim()) params.set('name', filters.name.trim());
    if (filters.venue?.trim()) params.set('venue', filters.venue.trim());
    if (filters.category && filters.category !== 'all') {
      params.set('category', filters.category);
    }
    if (filters.startDate) params.set('startDate', filters.startDate);
    if (filters.endDate) params.set('endDate', filters.endDate);
    if (filters.minPrice !== undefined && filters.minPrice !== '') {
      params.set('minPrice', filters.minPrice);
    }
    if (filters.maxPrice !== undefined && filters.maxPrice !== '') {
      params.set('maxPrice', filters.maxPrice);
    }
    if (filters.includePast) params.set('includePast', 'true');

    const queryString = params.toString();
    const data = await apiRequest<{ events: EventItem[] }>(
      `/api/events/search${queryString ? `?${queryString}` : ''}`,
      { method: 'GET' },
      token
    );
    return data.events;
  },

  async create(token: string, payload: EventPayload): Promise<EventItem> {
    const data = await apiRequest<{ event: EventItem }>(
      '/api/events',
      {
        method: 'POST',
        body: JSON.stringify(payload)
      },
      token
    );
    return data.event;
  },

  async update(
    token: string,
    id: string,
    payload: Partial<EventPayload>
  ): Promise<EventItem> {
    const data = await apiRequest<{ event: EventItem }>(
      `/api/events/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload)
      },
      token
    );
    return data.event;
  },

  async remove(token: string, id: string): Promise<void> {
    await apiRequest<{ message: string }>(
      `/api/events/${id}`,
      { method: 'DELETE' },
      token
    );
  },

  async addSeats(token: string, id: string, seats: number): Promise<EventItem> {
    const data = await apiRequest<{ event: EventItem }>(
      `/api/events/${id}/add-seats`,
      {
        method: 'POST',
        body: JSON.stringify({ seats })
      },
      token
    );
    return data.event;
  },

  bookTickets(
    token: string,
    id: string,
    tickets: number
  ): Promise<{ booking: BookingItem; event: EventItem }> {
    return apiRequest<{ booking: BookingItem; event: EventItem }>(
      `/api/events/${id}/book`,
      {
        method: 'POST',
        body: JSON.stringify({ tickets })
      },
      token
    );
  }
};

export const bookingsApi = {
  async listMine(token: string): Promise<BookingItem[]> {
    const data = await apiRequest<{ bookings: BookingItem[] }>(
      '/api/bookings/me',
      { method: 'GET' },
      token
    );
    return data.bookings;
  },

  cancel(
    token: string,
    bookingId: string
  ): Promise<{ booking: BookingItem; event: EventItem }> {
    return apiRequest<{ booking: BookingItem; event: EventItem }>(
      `/api/bookings/${bookingId}/cancel`,
      { method: 'POST' },
      token
    );
  }
};
