import { describe, expect, it } from 'vitest';
import { GENERIC_ERROR } from '@/lib/errors';
import { ANSWER_REJECTIONS, describeAttemptError, messageForAttemptCode } from './errors';

/** UI-04 for the student RPCs. */
describe('attempt errors', () => {
  it('maps every start refusal from ATT-02 to its own sentence', () => {
    for (const code of [
      'NOT_ASSIGNED',
      'NOT_AVAILABLE',
      'NOT_OPEN',
      'CLOSED',
      'LATE_ENTRY_CLOSED',
      'NO_ATTEMPTS_LEFT',
    ]) {
      expect(messageForAttemptCode(code)).not.toBe(GENERIC_ERROR);
    }
    expect(messageForAttemptCode('NOT_ACTIVE')).toMatch(/not active/);
  });

  it('reads the code out of a supabase error and falls back to the generic text', () => {
    expect(describeAttemptError({ code: 'P0001', message: 'SESSION_REPLACED' })).toEqual({
      code: 'SESSION_REPLACED',
      message: 'This test is open on another tab or device.',
    });
    expect(describeAttemptError({ code: 'XX000', message: 'boom' }).message).toBe(GENERIC_ERROR);
  });

  it('explains every per-answer rejection the save RPC can return', () => {
    for (const reason of [
      'INVALID_NUMBER',
      'TOO_MANY_OPTIONS',
      'UNKNOWN_OPTION',
      'UNKNOWN_ITEM',
      'INVALID_SELECTION',
      'NOT_KNOWN_NOT_ALLOWED',
      'NOT_KNOWN_WITH_ANSWER',
      'DEADLINE_PASSED',
      'INVALID_INPUT',
    ]) {
      expect(ANSWER_REJECTIONS[reason]).toBeTruthy();
    }
  });
});
