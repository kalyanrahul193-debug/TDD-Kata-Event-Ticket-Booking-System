import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalShellProps {
  titleId: string;
  title: string;
  subtitle?: string;
  badge?: string;
  maxWidthClass?: string;
  closeLabel?: string;
  onClose: () => void;
  children: React.ReactNode;
}

export function ModalShell({
  titleId,
  title,
  subtitle,
  badge,
  maxWidthClass = 'max-w-md',
  closeLabel = 'Close modal',
  onClose,
  children
}: ModalShellProps) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div className={`glass-panel max-h-[90vh] w-full ${maxWidthClass} overflow-y-auto p-6`}>
        <div className="flex items-start justify-between gap-4">
          <div>
            {badge && (
              <span className="mb-2 inline-block rounded-md border border-indigo-500/30 bg-indigo-500/15 px-2 py-0.5 font-mono text-xs text-indigo-300">
                {badge}
              </span>
            )}
            <h2 id={titleId} className="font-display text-xl font-bold text-white">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-sm text-slate-300">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}
