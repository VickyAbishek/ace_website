import { z } from 'zod';
import type { QuestionType } from '@/lib/questions/payload';

/**
 * The test builder's working copy (PLAN §8.5). The browser edits this; Server Actions validate it with the
 * schemas below and the database validates it again (private.apply_test_details / replace_test_paper).
 * Every helper returns a new object: the builder state is never mutated in place.
 */

export const TEST_MODES = ['exam', 'practice'] as const;
export const EVALUATION_MODES = ['teacher', 'instant'] as const;
export const PRESET_IDS = ['neet', 'ssc', 'gate', 'tnpsc', 'none', 'custom'] as const;
export type PresetId = (typeof PRESET_IDS)[number];
export type TestPhase = 'draft' | 'scheduled' | 'open' | 'closed' | 'archived';

export const MAX_SECTIONS = 20;
export const MAX_ITEMS = 500;

/** What the builder shows for a question (private.question_brief: never a key or explanation). */
export interface QuestionBrief {
  question_id: string;
  number: number;
  type: QuestionType;
  difficulty: number | null;
  stem: string;
  has_tamil: boolean;
  subject: string;
  topic: string | null;
  archived: boolean;
  version_no: number;
  current_version_no: number;
  times_used: number;
  last_used_at: string | null;
}

export interface ItemDraft {
  question: QuestionBrief;
  marks: number | null; // null = the test default
  negative_marks: number | null;
}

export interface SectionDraft {
  key: string; // client-only identity for React lists and drag-and-drop
  title: string;
  instructions: string;
  items: ItemDraft[];
}

export interface Preset {
  id: Exclude<PresetId, 'custom'>;
  label: string;
  marks: number;
  negative: number;
  answer_not_known_option: boolean;
  blank_penalty: number;
}

export interface Marking {
  marking_preset: PresetId;
  default_marks: number;
  default_negative: number;
  answer_not_known_option: boolean;
  blank_penalty: number;
}

// ---------------------------------------------------------------- validation (Server Action input)
const nullableInt = (min: number, max: number, message: string) =>
  z.number({ error: message }).int(message).min(min, message).max(max, message).nullable();
const marks = (positive: boolean) =>
  z
    .number({ error: 'Enter marks as a number.' })
    .min(0, 'Marks cannot be negative.')
    .max(1000, 'Marks can be at most 1000.')
    .refine((v) => !positive || v > 0, 'Marks must be more than 0.')
    .refine((v) => Math.round(v * 1000) === v * 1000, 'Use at most three decimals.');
const isoOrNull = z.iso.datetime({ offset: true, error: 'Enter a valid date and time.' }).nullable();

export const detailsSchema = z.object({
  title: z.string().trim().min(1, 'Give the test a title.').max(200, 'Keep the title under 200 characters.'),
  description: z.string().trim().max(2000, 'Keep the description under 2,000 characters.'),
  instructions: z.string().trim().max(10000, 'Keep the instructions under 10,000 characters.'),
  category_id: z.guid().nullable(),
});

export const rulesSchema = z.object({
  mode: z.enum(TEST_MODES),
  duration_minutes: nullableInt(1, 1440, 'Duration must be 1 to 1,440 minutes.'),
  opens_at: isoOrNull,
  closes_at: isoOrNull,
  results_release_at: isoOrNull,
  late_entry_minutes: nullableInt(0, 1440, 'Late entry must be 0 to 1,440 minutes.'),
  max_attempts: nullableInt(1, 100, 'Attempts must be 1 to 100.'),
  shuffle_questions: z.boolean(),
  shuffle_options: z.boolean(),
  solutions_visible: z.boolean(),
  evaluation_mode: z.enum(EVALUATION_MODES),
  marking_preset: z.enum(PRESET_IDS),
  default_marks: marks(true),
  default_negative: marks(false),
  answer_not_known_option: z.boolean(),
  blank_penalty: marks(false),
});

export const sectionsSchema = z
  .array(
    z.object({
      title: z.string().trim().max(120, 'Keep section titles under 120 characters.'),
      instructions: z.string().trim().max(2000, 'Keep section instructions under 2,000 characters.'),
      items: z.array(
        z.object({
          question_id: z.guid(),
          marks: marks(true).nullable(),
          negative_marks: marks(false).nullable(),
        }),
      ),
    }),
  )
  .max(MAX_SECTIONS, `A test can have up to ${MAX_SECTIONS} sections.`)
  .refine((s) => s.reduce((n, sec) => n + sec.items.length, 0) <= MAX_ITEMS, {
    message: `A test can have up to ${MAX_ITEMS} questions.`,
  });

export type DetailsInput = z.infer<typeof detailsSchema>;
export type RulesInput = z.infer<typeof rulesSchema>;
export type SectionsInput = z.infer<typeof sectionsSchema>;

/** The paper as the save RPC wants it: question ids and per-item overrides only. */
export function sectionsPayload(sections: SectionDraft[]): SectionsInput {
  return sections.map((s) => ({
    title: s.title,
    instructions: s.instructions,
    items: s.items.map((i) => ({
      question_id: i.question.question_id,
      marks: i.marks,
      negative_marks: i.negative_marks,
    })),
  }));
}

// ---------------------------------------------------------------- marks
export function effectiveMarks(item: ItemDraft, m: Pick<Marking, 'default_marks' | 'default_negative'>) {
  return {
    marks: item.marks ?? m.default_marks,
    negative: item.negative_marks ?? m.default_negative,
    overridden: item.marks !== null || item.negative_marks !== null,
  };
}

export function totals(sections: SectionDraft[], m: Pick<Marking, 'default_marks' | 'default_negative'>) {
  let questions = 0;
  let marksTotal = 0;
  let overrides = 0;
  for (const s of sections) {
    for (const i of s.items) {
      const e = effectiveMarks(i, m);
      questions += 1;
      marksTotal += e.marks;
      if (e.overridden) overrides += 1;
    }
  }
  return { questions, marks: Math.round(marksTotal * 1000) / 1000, overrides };
}

/** "+2 / −0.5": how marks read everywhere in the builder. */
export function formatMarks(marksValue: number, negative: number): string {
  const n = (v: number) => String(Math.round(v * 1000) / 1000);
  return negative > 0 ? `+${n(marksValue)} / −${n(negative)}` : `+${n(marksValue)}`;
}

/** Marking values for a preset; "custom" keeps the current numbers. */
export function applyPreset(current: Marking, id: PresetId, presets: Preset[]): Marking {
  if (id === 'custom') return { ...current, marking_preset: 'custom' };
  const p = presets.find((x) => x.id === id);
  if (!p) return current;
  return {
    marking_preset: id,
    default_marks: p.marks,
    default_negative: p.negative,
    answer_not_known_option: p.answer_not_known_option,
    blank_penalty: p.blank_penalty,
  };
}

// ---------------------------------------------------------------- paper editing (immutable)
let keySeq = 0;
export const newSectionKey = () => `s${Date.now().toString(36)}${(keySeq++).toString(36)}`;

export function emptySection(position: number): SectionDraft {
  return { key: newSectionKey(), title: `Section ${position}`, instructions: '', items: [] };
}

/** Question ids already anywhere in the test. */
export function questionIdsIn(sections: SectionDraft[]): Set<string> {
  return new Set(sections.flatMap((s) => s.items.map((i) => i.question.question_id)));
}

/** Append questions to one section, skipping any already in the test. Returns the new sections and how many were added. */
export function addQuestions(
  sections: SectionDraft[],
  sectionKey: string,
  briefs: QuestionBrief[],
): { sections: SectionDraft[]; added: number } {
  const present = questionIdsIn(sections);
  const fresh: ItemDraft[] = [];
  for (const b of briefs) {
    if (present.has(b.question_id)) continue;
    present.add(b.question_id);
    fresh.push({ question: b, marks: null, negative_marks: null });
  }
  return {
    sections: sections.map((s) => (s.key === sectionKey ? { ...s, items: [...s.items, ...fresh] } : s)),
    added: fresh.length,
  };
}

export function removeItem(sections: SectionDraft[], sectionKey: string, index: number): SectionDraft[] {
  return sections.map((s) =>
    s.key === sectionKey ? { ...s, items: s.items.filter((_, i) => i !== index) } : s,
  );
}

/** Move an item within its section (drag-and-drop or the up/down buttons). Out-of-range moves are ignored. */
export function moveItem(
  sections: SectionDraft[],
  sectionKey: string,
  from: number,
  to: number,
): SectionDraft[] {
  return sections.map((s) => {
    if (s.key !== sectionKey || from === to) return s;
    if (from < 0 || to < 0 || from >= s.items.length || to >= s.items.length) return s;
    const items = [...s.items];
    const [moved] = items.splice(from, 1);
    items.splice(to, 0, moved!);
    return { ...s, items };
  });
}

export function updateItem(
  sections: SectionDraft[],
  sectionKey: string,
  index: number,
  patch: Partial<Pick<ItemDraft, 'marks' | 'negative_marks'>>,
): SectionDraft[] {
  return sections.map((s) =>
    s.key === sectionKey
      ? { ...s, items: s.items.map((it, i) => (i === index ? { ...it, ...patch } : it)) }
      : s,
  );
}

export function updateSection(
  sections: SectionDraft[],
  sectionKey: string,
  patch: Partial<Pick<SectionDraft, 'title' | 'instructions'>>,
): SectionDraft[] {
  return sections.map((s) => (s.key === sectionKey ? { ...s, ...patch } : s));
}

/** Remove a section; its questions go with it. The last section stays (a test always has one). */
export function removeSection(sections: SectionDraft[], sectionKey: string): SectionDraft[] {
  return sections.length <= 1 ? sections : sections.filter((s) => s.key !== sectionKey);
}

/** Parse a marks input: '' → null (use the default), otherwise a number or NaN for the field to flag. */
export function parseMarksInput(raw: string): number | null {
  const v = raw.trim();
  if (v === '') return null;
  return /^\d+(\.\d{1,3})?$/.test(v) ? Number(v) : Number.NaN;
}
