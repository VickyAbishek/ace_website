import { describe, expect, it } from 'vitest';
import { keySchema } from './key';

describe('corrected key', () => {
  it('accepts numeric bounds typed as text or numbers', () => {
    expect(keySchema.parse({ numeric_min: '1.5', numeric_max: 2 })).toEqual({ numeric_min: 1.5, numeric_max: 2 });
  });

  it('refuses an empty numeric bound instead of turning it into 0 (SECURITY-REVIEW A3)', () => {
    expect(keySchema.safeParse({ numeric_min: '', numeric_max: '5' }).success).toBe(false);
    expect(keySchema.safeParse({ numeric_min: '  ', numeric_max: '5' }).success).toBe(false);
    expect(keySchema.safeParse({ numeric_min: 'abc', numeric_max: '5' }).success).toBe(false);
  });

  it('refuses a minimum above the maximum', () => {
    expect(keySchema.safeParse({ numeric_min: '6', numeric_max: '5' }).success).toBe(false);
  });

  it('accepts option keys and null (back to the question key)', () => {
    expect(keySchema.parse({ correct_option_ids: ['a'] })).toEqual({ correct_option_ids: ['a'] });
    expect(keySchema.parse(null)).toBeNull();
  });
});
