import { describe, expect, it } from 'vitest';
import { createDatabase } from '../../src/db/database';

describe('createDatabase (Unit)', () => {
  it('rejects in-memory database paths', () => {
    expect(() => createDatabase(':memory:')).toThrow(/in-memory/i);
    expect(() => createDatabase('file::memory:?cache=shared')).toThrow(/in-memory/i);
    expect(() => createDatabase('   ')).toThrow(/in-memory/i);
  });
});
