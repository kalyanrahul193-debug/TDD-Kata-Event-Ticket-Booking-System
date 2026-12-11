import { ValidationError } from './errors';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function requireNonEmptyString(
  value: unknown,
  fieldName: string,
  minLength = 1
): string {
  if (typeof value !== 'string') {
    throw new ValidationError(`${fieldName} is required`);
  }
  const trimmed = value.trim();
  if (trimmed.length < minLength) {
    if (minLength > 1) {
      throw new ValidationError(`${fieldName} must be at least ${minLength} characters long`);
    }
    throw new ValidationError(`${fieldName} is required`);
  }
  return trimmed;
}

export function requireValidEmail(value: unknown): string {
  if (typeof value !== 'string') {
    throw new ValidationError('A valid email address is required');
  }
  const normalized = value.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(normalized)) {
    throw new ValidationError('A valid email address is required');
  }
  return normalized;
}

export function requirePositiveWholeNumber(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    throw new ValidationError(`${fieldName} must be a whole number of at least 1`);
  }
  return value;
}

export function requireNonNegativeWholeNumber(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new ValidationError(`${fieldName} must be a non-negative whole number`);
  }
  return value;
}

export function requireNonNegativeNumber(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new ValidationError(`${fieldName} must be a non-negative number`);
  }
  return Math.round(value * 100) / 100;
}

export function requireIsoDateTime(value: unknown, fieldName: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new ValidationError(`${fieldName} must be a valid date and time`);
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new ValidationError(`${fieldName} must be a valid date and time`);
  }
  return parsed.toISOString();
}

export function extractRouteParam(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !raw.trim()) {
    throw new ValidationError('Route identifier parameter is required');
  }
  return raw.trim();
}
