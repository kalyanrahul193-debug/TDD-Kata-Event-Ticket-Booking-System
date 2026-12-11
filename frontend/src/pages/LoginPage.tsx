import React, { useState } from 'react';
import { Eye, EyeOff, Sparkles, Ticket } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in right now');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError('');
  };

  return (
    <div className="stage-backdrop flex min-h-screen items-center justify-center px-4 py-12">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-800/80 bg-slate-900/80 shadow-2xl backdrop-blur-xl md:grid-cols-5">
        <div className="flex flex-col justify-between bg-gradient-to-br from-indigo-600/25 via-slate-900 to-slate-950 p-8 md:col-span-2">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Live Event Ticketing</span>
            </div>
            <div className="mt-6 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/30">
                <Ticket className="h-6 w-6" />
              </div>
              <h2 className="font-display text-2xl font-bold text-white">StagePass</h2>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-slate-300">
              Discover concerts, craft conferences, championship sports, and live
              theatre. Reserve verified seats in seconds with instant booking control.
            </p>
          </div>

          <div className="mt-8 rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Quick Demo Credentials
            </p>
            <div className="mt-3 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => fillDemo('alex@stagepass.dev', 'User@123')}
                className="rounded-xl border border-slate-700/80 bg-slate-900 px-3 py-2 text-left text-xs text-slate-200 transition hover:border-indigo-500/50 hover:bg-slate-800"
              >
                <span className="font-semibold text-emerald-300">Customer:</span>{' '}
                alex@stagepass.dev
              </button>
              <button
                type="button"
                onClick={() => fillDemo('admin@stagepass.dev', 'Admin@123')}
                className="rounded-xl border border-slate-700/80 bg-slate-900 px-3 py-2 text-left text-xs text-slate-200 transition hover:border-amber-500/50 hover:bg-slate-800"
              >
                <span className="font-semibold text-amber-300">Admin:</span>{' '}
                admin@stagepass.dev
              </button>
            </div>
          </div>
        </div>

        <div className="p-8 sm:p-10 md:col-span-3">
          <h1 className="font-display text-2xl font-bold text-white">Sign In</h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Access upcoming events, manage tickets, and view your bookings.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-slate-300">
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-slate-300">
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="input-field pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label="Toggle input visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full">
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-400">
            New to StagePass?{' '}
            <Link to="/register" className="font-semibold text-indigo-400 hover:text-indigo-300">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
