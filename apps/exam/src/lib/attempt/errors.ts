import { codeOf, messageForCode } from '@/lib/errors';

/** Plain-English text for the student RPCs' codes (TEST-PLAN UI-04). The database sends only the code. */
const ATTEMPT_ERRORS: Record<string, string> = {
  NOT_ASSIGNED: 'This test is not assigned to you. If you think it should be, ask your teacher.',
  NOT_AVAILABLE: 'This test is not available any more. Go back to your tests.',
  NOT_OPEN: 'This test has not opened yet. Come back at the opening time.',
  CLOSED: 'This test has closed.',
  LATE_ENTRY_CLOSED: 'Entry to this test has closed. Talk to your teacher if you were held up.',
  NO_ATTEMPTS_LEFT: 'You have used all your attempts at this test.',
  SESSION_REPLACED: 'This test is open on another tab or device.',
  DEADLINE_PASSED: 'Time is up. Answers made after the end could not be saved.',
  TOO_MANY_ANSWERS: 'Too many answers in one save. Try again.',
  PAYLOAD_TOO_LARGE: 'That answer is too long to save.',
  NOT_FOUND: 'We could not find that attempt. Go back to your tests.',
};

/** Why one answer was refused (format problems only; correctness is never checked while writing). */
export const ANSWER_REJECTIONS: Record<string, string> = {
  INVALID_NUMBER: 'Enter a plain number, like 12 or -2.5 (use a dot for decimals).',
  TOO_MANY_OPTIONS: 'Choose only one option for this question.',
  UNKNOWN_OPTION: 'That option is no longer on this question. Choose again.',
  UNKNOWN_ITEM: 'This question is not part of your test.',
  INVALID_SELECTION: 'That answer does not fit this question.',
  NOT_KNOWN_NOT_ALLOWED: '"Answer not known" is not available on this question.',
  NOT_KNOWN_WITH_ANSWER: 'Choose either an option or "Answer not known", not both.',
  DEADLINE_PASSED: 'Time was up before this answer reached us.',
  INVALID_INPUT: 'That answer could not be saved.',
};

export function messageForAttemptCode(code: string | null): string {
  return (code && ATTEMPT_ERRORS[code]) || messageForCode(code);
}

export function describeAttemptError(error: { code?: string; message?: string } | null | undefined): {
  code: string | null;
  message: string;
} {
  const code = codeOf(error);
  return { code, message: messageForAttemptCode(code) };
}
