import { Calendar, LogOut, ShieldCheck, Ticket } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();

  if (!user) return null;

  const navLinkClass = (path: string) =>
    `inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
      location.pathname === path
        ? 'bg-indigo-600/20 text-indigo-300 ring-1 ring-indigo-500/40'
        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-600/25">
              <Ticket className="h-5 w-5" />
            </div>
            <div>
              <span className="font-display text-lg font-bold tracking-tight text-white">
                StagePass
              </span>
              <span className="ml-2 hidden rounded-md border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-400 sm:inline-block">
                Box Office
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-1.5" aria-label="Primary Navigation">
            <Link to="/" className={navLinkClass('/')}>
              <Calendar className="h-4 w-4" />
              <span>Upcoming Events</span>
            </Link>
            <Link to="/bookings" className={navLinkClass('/bookings')}>
              <Ticket className="h-4 w-4" />
              <span>My Bookings</span>
            </Link>
            {user.role === 'admin' && (
              <Link to="/admin" className={navLinkClass('/admin')}>
                <ShieldCheck className="h-4 w-4" />
                <span>Admin Console</span>
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-1.5">
            <div className="text-right">
              <p className="text-xs font-semibold text-slate-100">{user.name}</p>
              <p className="text-[11px] text-slate-400">{user.email}</p>
            </div>
            <span
              className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                user.role === 'admin'
                  ? 'border border-amber-500/30 bg-amber-500/15 text-amber-300'
                  : 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
              }`}
            >
              {user.role}
            </span>
          </div>

          <button
            type="button"
            onClick={logout}
            className="btn-secondary px-3 py-2 text-xs"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
