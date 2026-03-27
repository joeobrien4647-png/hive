import { describe, it, expect } from 'vitest';
import { checkPermissions } from './permissions';

describe('checkPermissions', () => {
  it('allows when no sources requested', () => {
    const result = checkPermissions({ read: [], write: [] }, [], 'read');
    expect(result.allowed).toBe(true);
    expect(result.denied).toEqual([]);
  });

  it('allows when agent has required read permissions', () => {
    const result = checkPermissions({ read: ['vault', 'anchor'], write: [] }, ['vault'], 'read');
    expect(result.allowed).toBe(true);
  });

  it('denies when agent lacks read permission', () => {
    const result = checkPermissions({ read: ['vault'], write: [] }, ['vault', 'consul'], 'read');
    expect(result.allowed).toBe(false);
    expect(result.denied).toEqual(['consul']);
  });

  it('checks write permissions separately', () => {
    const result = checkPermissions({ read: ['vault'], write: ['tasks'] }, ['tasks'], 'write');
    expect(result.allowed).toBe(true);
  });

  it('denies all when permissions are empty', () => {
    const result = checkPermissions({ read: [], write: [] }, ['vault'], 'read');
    expect(result.allowed).toBe(false);
    expect(result.denied).toEqual(['vault']);
  });
});
