import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import App from '../src/App';

describe('Authentication Flows (Frontend TDD)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated users to the login screen and submits login credentials', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.endsWith('/api/auth/login')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            token: 'jwt-token-123',
            user: { id: 'u1', name: 'Alex Mercer', email: 'alex@stagepass.dev', role: 'user' }
          })
        });
      }
      if (url.includes('/api/events')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ events: [] })
        });
      }
      return Promise.resolve({ ok: false, json: async () => ({ error: 'Unexpected call' }) });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument();

    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/email/i), 'alex@stagepass.dev');
    await user.type(screen.getByLabelText(/password/i), 'User@123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText(/alex mercer/i)).toBeInTheDocument();
    });
    expect(localStorage.getItem('stagepass_token')).toBe('jwt-token-123');
  });

  it('allows registering a new user account and displays validation errors from API', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 409,
      json: async () => ({ error: 'An account with this email already exists' })
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/register']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /create account/i })).toBeInTheDocument();

    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/full name/i), 'Jordan Lee');
    await user.type(screen.getByLabelText(/email/i), 'jordan@example.com');
    await user.type(screen.getByLabelText(/password/i), 'Secret123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/an account with this email already exists/i)
      ).toBeInTheDocument();
    });
  });
});
