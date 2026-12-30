import { codeOf, messageForCode } from '@/lib/errors';

/**
 * Plain-English text for the codes the question RPCs raise (editor) and return per row (import).
 * Import codes may carry a detail after a colon: "UNKNOWN_TOPIC:Calculus", "CORRECT_EMPTY_OPTION:E".
 */
const QUESTION_ERRORS: Record<string, (detail: string) => string> = {
  ROW_INVALID: () => 'This row could not be read.',
  INVALID_TYPE: (d) =>
    d ? `"${d}" is not a question type. Leave the type column empty for one correct answer, or use multiple or numeric.` : 'Choose a question type.',
  STEM_REQUIRED: () => 'Question text is missing.',
  TEXT_TOO_LONG: () =>
    'Some text is too long. Keep questions and explanations under 10,000 characters and options under 2,000.',
  UNKNOWN_SUBJECT: (d) =>
    d && d !== '(blank)'
      ? `No subject named "${d}". Check the spelling, or ask an admin to add it.`
      : 'Choose a subject.',
  UNKNOWN_TOPIC: (d) =>
    d
      ? `No topic named "${d}" in this subject. Ask an admin to add it.`
      : 'That topic is not in this subject.',
  UNKNOWN_CATEGORY: (d) =>
    d
      ? `No exam category named ${d
          .split(';')
          .map((n) => `"${n}"`)
          .join(', ')}.`
      : 'That exam category no longer exists.',
  TOPIC_NAME_TOO_LONG: () => 'Topic names can be up to 80 characters.',
  INVALID_DIFFICULTY: () => 'Difficulty must be a number from 1 to 5.',
  INVALID_TAGS: () => 'Use up to 20 tags of up to 40 characters each.',
  INVALID_MEDIA: () => 'An image is not valid. Remove it and upload it again.',
  OPTIONS_COUNT: () => 'A question needs 2 to 6 options.',
  OPTION_TEXT_REQUIRED: () => 'Every option needs English text.',
  CORRECT_MISSING: () =>
    'The correct answer is missing. Put the option letter in "correct", for example B or A;C.',
  CORRECT_INVALID: (d) => `"${d}" is not an option letter. Use A to F, and separate several with ";".`,
  CORRECT_EMPTY_OPTION: (d) => `The answer ${d} points at an empty option.`,
  KEY_SINGLE_NEEDS_ONE: () => 'This question has one correct answer: put a single letter in "correct", for example B.',
  KEY_MULTIPLE_NEEDS_ONE: () => 'Mark at least one correct answer.',
  KEY_NUMERIC_RANGE: () => 'Enter the correct number, or a range where the lowest is not above the highest.',
  NUMERIC_HAS_OPTIONS: () =>
    'A numeric question has no options. Clear the option columns or change the type.',
  NUMERIC_USE_DOT: (d) => `Use a dot for decimals: "${d.replace(',', '.')}".`,
  NUMERIC_INVALID: (d) => (d ? `"${d}" is not a number.` : 'Enter a number.'),
  TYPE_LOCKED: () =>
    "This question is already in a test, so its type can't change. Duplicate it to make a different type.",
};

export function describeQuestionError(code: string): string {
  const at = code.indexOf(':');
  const key = at === -1 ? code : code.slice(0, at);
  const detail = at === -1 ? '' : code.slice(at + 1);
  const describe = QUESTION_ERRORS[key];
  return describe ? describe(detail) : messageForCode(key);
}

export function messageForQuestionError(
  error: { code?: string; message?: string } | null | undefined,
): string {
  const code = codeOf(error);
  return code ? describeQuestionError(code) : messageForCode(null);
}
