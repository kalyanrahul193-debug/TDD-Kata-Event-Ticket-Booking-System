export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD'
  }).format(amount);
}

export function formatEventDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  }).format(date);
}

export function toDateTimeLocalValue(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function hasEventStarted(dateTimeIso: string): boolean {
  return new Date(dateTimeIso).getTime() <= Date.now();
}

const CATEGORY_BADGES: Record<string, string> = {
  concert: 'border-fuchsia-500/30 bg-fuchsia-500/15 text-fuchsia-300',
  conference: 'border-sky-500/30 bg-sky-500/15 text-sky-300',
  sports: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
  theatre: 'border-amber-500/30 bg-amber-500/15 text-amber-300'
};

export function getCategoryBadgeClass(category: string): string {
  return (
    CATEGORY_BADGES[category.toLowerCase()] ||
    'border-indigo-500/30 bg-indigo-500/15 text-indigo-300'
  );
}
