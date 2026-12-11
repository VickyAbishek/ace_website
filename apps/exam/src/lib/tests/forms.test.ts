import { describe, expect, it } from 'vitest';
import { markingOf, rulesFormFrom, rulesFromForm, type RulesSource } from './forms';

const source: RulesSource = {
  mode: 'exam',
  duration_minutes: 60,
  opens_at: '2026-12-20T04:00:00.000Z',
  closes_at: '2026-12-20T05:30:00.000Z',
  late_entry_minutes: 15,
  max_attempts: 1,
  shuffle_questions: true,
  shuffle_options: true,
  solutions_visible: true,
  evaluation_mode: 'teacher',
  marking_preset: 'ssc',
  default_marks: 2,
  default_negative: 0.5,
  answer_not_known_option: false,
  blank_penalty: 0,
};

describe('rules form', () => {
  it('shows times in IST and round-trips', () => {
    const f = rulesFormFrom(source);
    expect(f.opens).toBe('2026-12-20T09:30');
    expect(f.closes).toBe('2026-12-20T11:00');
    const back = rulesFromForm(f);
    expect(back).toEqual({ ok: true, value: source });
  });

  it('lets a draft be saved half-done', () => {
    const f = { ...rulesFormFrom(source), duration: '', opens: '', closes: '' };
    const r = rulesFromForm(f);
    expect(r.ok && r.value).toMatchObject({ duration_minutes: null, opens_at: null, closes_at: null });
  });

  it('forces instant marking for practice and allows unlimited attempts', () => {
    const r = rulesFromForm({ ...rulesFormFrom(source), mode: 'practice', attempts: '' });
    expect(r.ok && r.value).toMatchObject({ evaluation_mode: 'instant', max_attempts: null });
    const exam = rulesFromForm({ ...rulesFormFrom(source), attempts: '' });
    expect(exam.ok && exam.value.max_attempts).toBe(1);
  });

  it('explains format problems', () => {
    expect(rulesFromForm({ ...rulesFormFrom(source), duration: '1.5' })).toEqual({
      ok: false,
      message: 'Duration must be 1 to 1,440 minutes.',
    });
    expect(rulesFromForm({ ...rulesFormFrom(source), closes: '2026-12-20T09:00' })).toEqual({
      ok: false,
      message: 'The test must close after it opens.',
    });
    expect(rulesFromForm({ ...rulesFormFrom(source), negative: '0,5' }).ok).toBe(false);
    expect(rulesFromForm({ ...rulesFormFrom(source), opens: '2026-13-40T99:00' }).ok).toBe(false);
  });

  it('reads the marking numbers', () => {
    expect(
      markingOf({ ...rulesFormFrom(source), marking_preset: 'custom', marks: '3', negative: '0.75' }),
    ).toEqual({
      marking_preset: 'custom',
      default_marks: 3,
      default_negative: 0.75,
      answer_not_known_option: false,
      blank_penalty: 0,
    });
  });
});
