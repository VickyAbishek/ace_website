import { describe, expect, it } from 'vitest';
import { describeQuestionError, messageForQuestionError } from './errors';

describe('describeQuestionError', () => {
  it.each([
    ['NUMERIC_USE_DOT:11,5', 'Use a dot for decimals: "11.5".'],
    ['UNKNOWN_CATEGORY:Moon Exam;Sun', 'No exam category named "Moon Exam", "Sun".'],
    ['CORRECT_EMPTY_OPTION:E', 'The answer E points at an empty option.'],
    ['KEY_SINGLE_NEEDS_ONE', 'This question has one correct answer: put a single letter in "correct", for example B.'],
    ['UNKNOWN_SUBJECT:(blank)', 'Choose a subject.'],
  ])('%s', (code, text) => {
    expect(describeQuestionError(code)).toBe(text);
  });

  it('falls back to the shared messages', () => {
    expect(describeQuestionError('FORBIDDEN')).toMatch(/permission/);
    expect(messageForQuestionError({ code: 'P0001', message: 'TYPE_LOCKED' })).toMatch(/already in a test/);
  });
});

describe('every code the question RPCs raise has its own wording', () => {
  const codes = [
    'ROW_INVALID',
    'INVALID_TYPE',
    'INVALID_TYPE:x',
    'STEM_REQUIRED',
    'TEXT_TOO_LONG',
    'UNKNOWN_SUBJECT',
    'UNKNOWN_SUBJECT:Astro',
    'UNKNOWN_TOPIC',
    'UNKNOWN_TOPIC:Calc',
    'UNKNOWN_CATEGORY',
    'INVALID_DIFFICULTY',
    'INVALID_TAGS',
    'INVALID_MEDIA',
    'OPTIONS_COUNT',
    'OPTION_TEXT_REQUIRED',
    'CORRECT_MISSING',
    'CORRECT_INVALID:Z',
    'KEY_MULTIPLE_NEEDS_ONE',
    'KEY_NUMERIC_RANGE',
    'NUMERIC_HAS_OPTIONS',
    'NUMERIC_INVALID',
    'NUMERIC_INVALID:abc',
    'TYPE_LOCKED',
  ];
  it.each(codes)('%s', (code) => {
    const text = describeQuestionError(code);
    expect(text).not.toMatch(/Something went wrong/);
    expect(text.length).toBeGreaterThan(10);
  });

  it('an unknown code gets the generic message', () => {
    expect(describeQuestionError('NEVER_HEARD_OF_IT')).toMatch(/Something went wrong/);
    expect(messageForQuestionError(null)).toMatch(/Something went wrong/);
  });
});
