import { describe, expect, it } from 'vitest';
import { GENERIC_ERROR, SUPPORT_PHONE, codeOf, messageForCode, messageForError } from './errors';

describe('messageForCode (UI-04)', () => {
  it.each([
    'NOT_ACTIVE',
    'FORBIDDEN',
    'NOT_FOUND',
    'INVALID_STATE',
    'UNKNOWN_BATCH',
    'LAST_ADMIN',
    'SELF_CHANGE',
    'DUPLICATE',
  ])('gives %s its own message', (code) => {
    expect(messageForCode(code)).not.toBe(GENERIC_ERROR);
  });

  it('falls back to a generic message with the support phone for unknown codes', () => {
    expect(messageForCode('SOMETHING_NEW')).toBe(GENERIC_ERROR);
    expect(messageForCode(null)).toContain(SUPPORT_PHONE);
  });
});

describe('codeOf', () => {
  it('reads our coded RPC errors', () => {
    expect(codeOf({ code: 'P0001', message: 'LAST_ADMIN' })).toBe('LAST_ADMIN');
  });

  it('maps unique and permission violations', () => {
    expect(codeOf({ code: '23505', message: 'duplicate key value violates unique constraint' })).toBe(
      'DUPLICATE',
    );
    expect(codeOf({ code: '42501', message: 'permission denied for table people' })).toBe('FORBIDDEN');
  });

  it('never passes raw database text through as a code', () => {
    expect(codeOf({ code: 'P0001', message: 'some internal detail' })).toBeNull();
    expect(codeOf({ code: '08006', message: 'connection failure' })).toBeNull();
    expect(codeOf(null)).toBeNull();
  });

  it('messageForError combines both', () => {
    expect(messageForError({ code: 'P0001', message: 'FORBIDDEN' })).toMatch(/permission/);
  });
});
