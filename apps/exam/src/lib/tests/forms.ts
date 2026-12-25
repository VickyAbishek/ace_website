import { rulesSchema, type Marking, type PresetId, type RulesInput } from './draft';
import { isoToIstLocal, istLocalToIso } from './time';

/**
 * The Rules step keeps what the person typed (strings) and converts once, on save. Times are IST
 * datetime-local strings in the form and UTC ISO strings on the wire.
 */
export interface RulesForm {
  mode: 'exam' | 'practice';
  duration: string;
  opens: string; // "2026-12-20T09:30" IST
  closes: string;
  /** When results publish (IST); blank = the close + 30 minutes. */
  releases: string;
  lateEntry: string;
  attempts: string;
  shuffle_questions: boolean;
  shuffle_options: boolean;
  solutions_visible: boolean;
  evaluation_mode: 'teacher' | 'instant';
  marking_preset: PresetId;
  marks: string;
  negative: string;
  blank_penalty: string;
  answer_not_known_option: boolean;
}

export interface RulesSource extends Marking {
  mode: 'exam' | 'practice';
  duration_minutes: number | null;
  opens_at: string | null;
  closes_at: string | null;
  results_release_at: string | null;
  late_entry_minutes: number | null;
  max_attempts: number | null;
  shuffle_questions: boolean;
  shuffle_options: boolean;
  solutions_visible: boolean;
  evaluation_mode: 'teacher' | 'instant';
}

const str = (v: number | null) => (v === null ? '' : String(v));

export function rulesFormFrom(t: RulesSource): RulesForm {
  return {
    mode: t.mode,
    duration: str(t.duration_minutes),
    opens: isoToIstLocal(t.opens_at),
    closes: isoToIstLocal(t.closes_at),
    releases: isoToIstLocal(t.results_release_at),
    lateEntry: str(t.late_entry_minutes),
    attempts: str(t.max_attempts),
    shuffle_questions: t.shuffle_questions,
    shuffle_options: t.shuffle_options,
    solutions_visible: t.solutions_visible,
    evaluation_mode: t.evaluation_mode,
    marking_preset: t.marking_preset,
    marks: String(t.default_marks),
    negative: String(t.default_negative),
    blank_penalty: String(t.blank_penalty),
    answer_not_known_option: t.answer_not_known_option,
  };
}

/** The marking part of the form, with any typed numbers applied (custom only). */
export function markingOf(f: RulesForm): Marking {
  return {
    marking_preset: f.marking_preset,
    default_marks: Number(f.marks),
    default_negative: Number(f.negative),
    answer_not_known_option: f.answer_not_known_option,
    blank_penalty: Number(f.blank_penalty),
  };
}

const intOrNull = (s: string): number | null =>
  s.trim() === '' ? null : /^\d+$/.test(s.trim()) ? Number(s) : Number.NaN;
const decimal = (s: string): number => (/^\d+(\.\d+)?$/.test(s.trim()) ? Number(s) : Number.NaN);

export type RulesResult = { ok: true; value: RulesInput } | { ok: false; message: string };

/**
 * Convert and check the form. Only format problems are caught here; whether the test is complete (a window,
 * a duration for exams) is the publish checklist's job, so drafts can be saved half-done.
 */
export function rulesFromForm(f: RulesForm): RulesResult {
  if (f.opens && !istLocalToIso(f.opens))
    return { ok: false, message: 'Enter a valid opening date and time.' };
  if (f.closes && !istLocalToIso(f.closes))
    return { ok: false, message: 'Enter a valid closing date and time.' };
  if (f.releases && !istLocalToIso(f.releases))
    return { ok: false, message: 'Enter a valid date and time for results.' };
  const practice = f.mode === 'practice';
  const candidate = {
    mode: f.mode,
    duration_minutes: intOrNull(f.duration),
    opens_at: f.opens ? istLocalToIso(f.opens) : null,
    closes_at: f.closes ? istLocalToIso(f.closes) : null,
    results_release_at: !practice && f.releases ? istLocalToIso(f.releases) : null,
    late_entry_minutes: intOrNull(f.lateEntry),
    max_attempts: practice ? intOrNull(f.attempts) : (intOrNull(f.attempts) ?? 1),
    shuffle_questions: f.shuffle_questions,
    shuffle_options: f.shuffle_options,
    solutions_visible: f.solutions_visible,
    evaluation_mode: practice ? 'instant' : f.evaluation_mode,
    marking_preset: f.marking_preset,
    default_marks: decimal(f.marks),
    default_negative: decimal(f.negative),
    answer_not_known_option: f.answer_not_known_option,
    blank_penalty: decimal(f.blank_penalty),
  };
  const parsed = rulesSchema.safeParse(candidate);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Check the rules.' };
  if (parsed.data.opens_at && parsed.data.closes_at && parsed.data.closes_at <= parsed.data.opens_at) {
    return { ok: false, message: 'The test must close after it opens.' };
  }
  const { closes_at, results_release_at } = parsed.data;
  if (closes_at && results_release_at && results_release_at < closes_at) {
    return { ok: false, message: 'Results must publish after the test closes.' };
  }
  return { ok: true, value: parsed.data };
}
