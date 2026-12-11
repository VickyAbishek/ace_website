import { describe, expect, it } from 'vitest';
import { describeRowError, isUpsertReport } from './row-errors';

describe('describeRowError', () => {
  it('names the unknown batches', () => {
    expect(describeRowError('BATCH_UNKNOWN:B9;Evening')).toBe('No open batch named "B9", "Evening".');
  });

  it('explains each known code and falls back for new ones', () => {
    expect(describeRowError('ROLL_NO_TAKEN')).toMatch(/someone else/);
    expect(describeRowError('ROLE_INVALID')).toMatch(/student or teacher/);
    expect(describeRowError('SOMETHING_NEW')).toBe('This row has a problem.');
  });
});

describe('isUpsertReport', () => {
  it('accepts the RPC report shape and rejects anything else', () => {
    expect(isUpsertReport({ committed: false, dry_run: true, summary: {}, rows: [] })).toBe(true);
    expect(isUpsertReport({ ok: true })).toBe(false);
    expect(isUpsertReport(null)).toBe(false);
  });
});
