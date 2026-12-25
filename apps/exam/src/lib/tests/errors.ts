import { codeOf, messageForCode } from '@/lib/errors';
import type { BuilderStep } from './steps';

export type { BuilderStep };

/**
 * Plain-English text for the test builder's RPC codes (UI-04) and for each publish-checklist problem (TST-01).
 * Checklist details carry names, e.g. EMPTY_SECTION "English, GK" or ARCHIVED_QUESTION "Q-12, Q-40".
 */
const TEST_ERRORS: Record<string, (detail: string) => string> = {
  TITLE_REQUIRED: () => 'Give the test a title.',
  TEXT_TOO_LONG: () => 'Some text is too long. Shorten the title, description or instructions.',
  UNKNOWN_CATEGORY: () => 'That exam category no longer exists. Choose another.',
  UNKNOWN_PRESET: () => 'Choose a marking scheme.',
  INVALID_DURATION: () => 'Duration must be 1 to 1,440 minutes.',
  INVALID_LATE_ENTRY: () => 'Late entry must be 0 to 1,440 minutes after opening.',
  INVALID_ATTEMPTS: () => 'Attempts must be a whole number from 1 to 100.',
  INVALID_MARKS: () => 'Marks must be a number up to 1000 with at most three decimals.',
  INVALID_TIME: () => 'Enter a valid date and time.',
  INVALID_EXTRA_TIME: () => 'Extra time must be 0 to 1,440 minutes.',
  INVALID_COUNT: () => 'Pick 1 to 200 questions at a time.',
  INVALID_DAYS: () => 'Enter a number of days from 1 to 3,650.',
  TOO_MANY_SECTIONS: () => 'A test can have up to 20 sections.',
  TOO_MANY_ITEMS: () => 'A test can have up to 500 questions.',
  TOO_MANY_ASSIGNMENTS: () => 'Assign up to 50 batches and 500 students.',
  DUPLICATE_QUESTION: (d) => `${d || 'A question'} is in the test twice. Remove one copy.`,
  UNKNOWN_QUESTION: () => 'A question in this test no longer exists. Refresh the page.',
  UNKNOWN_BATCH: () => 'That batch no longer exists or was archived. Choose another.',
  UNKNOWN_STUDENT: () => 'Only active students can be assigned. Check the list.',
  NOT_ASSIGNED: () => 'This student is not assigned to the test.',
  REASON_REQUIRED: () => 'Say why, for the record (for example "Power cut at home").',
  OVERRIDE_EMPTY: () => 'Give extra time, extra attempts or a different window.',
  WINDOW_INVALID: () => 'The closing time must be after the opening time and in the future.',
  WINDOW_SHORTEN_LOCKED: () =>
    'This test has already opened, so it can only close later, not earlier. Students already writing keep their time.',
  EVALUATION_MODE_LOCKED: () => 'Marking can no longer change: practice tests are always marked on submit.',
  TEST_LOCKED: () =>
    'This test is published, so its questions and marks are locked. Duplicate it to make a changed copy.',
  TEST_IS_OPEN: () => 'Students may be writing this test now. Archive it after it closes.',
  PUBLISH_BLOCKED: () => 'This test is not ready yet. Fix the items in the checklist and publish again.',
  TEST_NOT_CLOSED: () =>
    'Students can still write this test (its window, an exception or a reopened attempt). Evaluate it after the last one closes.',
  NOT_EVALUATED: () =>
    'Evaluate the test first. If you changed a key or a question since, run the evaluation again.',
  INVALID_KEY: () =>
    "Choose the correct answer from this question's options (exactly one for single-answer questions).",
  INVALID_MINUTES: () => 'Give 1 to 600 minutes.',
  ATTEMPT_IN_PROGRESS: () => 'This student is already writing another attempt of this test.',
  SOLUTIONS_SEEN: () => 'This student could already see the answers, so the attempt cannot be reopened.',
};

export function describeTestError(code: string): string {
  const at = code.indexOf(':');
  const key = at === -1 ? code : code.slice(0, at);
  const detail = at === -1 ? '' : code.slice(at + 1);
  return TEST_ERRORS[key]?.(detail) ?? messageForCode(key);
}

export function messageForTestError(error: { code?: string; message?: string } | null | undefined): string {
  const code = codeOf(error);
  return code ? describeTestError(code) : messageForCode(null);
}

/** One checklist problem as a sentence the teacher can act on, and the builder step that fixes it. */

const CHECKLIST: Record<string, { step: BuilderStep; text: (d: string) => string }> = {
  NO_ITEMS: { step: 'questions', text: () => 'Add at least one question.' },
  EMPTY_SECTION: {
    step: 'questions',
    text: (d) =>
      `${d.includes(',') ? 'These sections are' : 'This section is'} empty: ${d}. Add questions or remove ${d.includes(',') ? 'them' : 'it'}.`,
  },
  ARCHIVED_QUESTION: {
    step: 'questions',
    text: (d) =>
      `Archived ${d.includes(',') ? 'questions are' : 'question is'} still in the test: ${d}. Remove or restore ${d.includes(',') ? 'them' : 'it'}.`,
  },
  MISSING_KEY: {
    step: 'questions',
    text: (d) => `No answer key for ${d}. Open the question and mark the answer.`,
  },
  WINDOW_MISSING: { step: 'rules', text: () => 'Set when the test opens and closes.' },
  WINDOW_INVALID: { step: 'rules', text: () => 'The test must close after it opens.' },
  WINDOW_PAST: { step: 'rules', text: () => 'The closing time has already passed. Choose a later time.' },
  NO_DURATION: { step: 'rules', text: () => 'Set how many minutes each student gets.' },
  NO_ASSIGNMENT: { step: 'assign', text: () => 'Assign at least one batch or student.' },
};

export function describeProblem(p: { code: string; detail: string }): { step: BuilderStep; text: string } {
  const c = CHECKLIST[p.code];
  return c ? { step: c.step, text: c.text(p.detail) } : { step: 'review', text: messageForCode(p.code) };
}
