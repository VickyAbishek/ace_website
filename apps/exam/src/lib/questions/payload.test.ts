import { describe, expect, it } from 'vitest';
import { emptyQuestion, forValidation, questionPayloadSchema, tamilProgress, toRpcPayload } from './payload';

const SUBJECT = '00000000-0000-4000-c000-0000000000c1';
const base = () => ({
  ...emptyQuestion(SUBJECT),
  stem: 'Q',
  options: [
    { text: 'a', text_ta: null, correct: true },
    { text: 'b', text_ta: null, correct: false },
  ],
});

describe('questionPayloadSchema', () => {
  it('accepts a valid single-correct question', () => {
    expect(questionPayloadSchema.safeParse(base()).success).toBe(true);
  });

  it.each([
    [
      'two answers on single',
      {
        options: [
          { text: 'a', correct: true },
          { text: 'b', correct: true },
        ],
      },
      'exactly one',
    ],
    [
      'no answer on multiple',
      {
        type: 'multiple',
        options: [
          { text: 'a', correct: false },
          { text: 'b', correct: false },
        ],
      },
      'at least one',
    ],
    ['one option', { options: [{ text: 'a', correct: true }] }, 'at least 2'],
    ['English stem missing', { stem: '  ' }, 'English question text'],
    ['decimal comma', { type: 'numeric', numeric_min: '0,5' }, 'dot'],
    ['min above max', { type: 'numeric', numeric_min: 5, numeric_max: 1 }, 'not be above'],
  ])('refuses %s', (_name, patch, message) => {
    const r = questionPayloadSchema.safeParse({ ...base(), ...patch });
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).toContain(message);
  });

  it('turns empty Tamil fields into null (they fall back to English, QB-15)', () => {
    const r = questionPayloadSchema.parse({ ...base(), stem_ta: '  ', explanation: '' });
    expect(r.stem_ta).toBeNull();
    expect(r.explanation).toBeNull();
  });

  it('sends options only for choice questions and the range only for numeric ones', () => {
    const numeric = questionPayloadSchema.parse({ ...base(), type: 'numeric', numeric_min: '2.5' });
    expect(toRpcPayload(numeric).options).toEqual([]);
    expect(toRpcPayload(questionPayloadSchema.parse({ ...base(), numeric_min: 3 })).numeric_min).toBeNull();
  });
});

describe('forValidation', () => {
  it('lets a numeric question save while the editor still holds blank option rows', () => {
    const q = { ...emptyQuestion(SUBJECT), type: 'numeric', stem: 'N', numeric_min: '2' };
    expect(questionPayloadSchema.safeParse(q).success).toBe(false);
    expect(questionPayloadSchema.safeParse(forValidation(q)).success).toBe(true);
  });

  it('ignores a stale numeric range on a choice question', () => {
    const q = { ...base(), numeric_min: '5', numeric_max: '1' };
    expect(questionPayloadSchema.safeParse(forValidation(q)).success).toBe(true);
  });
});

describe('tamilProgress (QB-15)', () => {
  it('counts the English fields that also have Tamil', () => {
    const q = { ...base(), stem_ta: 'கே', explanation: 'why' };
    expect(tamilProgress(q)).toEqual({ filled: 1, total: 4 });
  });
});
