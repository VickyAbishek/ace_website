import { z } from 'zod';

/**
 * The question payload shared by the editor and the `create_question` / `update_question` RPCs
 * (migration question_rpcs). The database's `private.normalise_question` is the authority; this schema
 * only gives a clear message before the round trip. Option ids never come from the browser.
 */

export const QUESTION_TYPES = ['single', 'multiple', 'numeric'] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

/** Plain words for staff: almost every question is "one answer", so the others read as exceptions. */
export const TYPE_LABEL: Record<QuestionType, string> = {
  single: 'One correct answer',
  multiple: 'More than one correct answer',
  numeric: 'Number answer',
};

/** Short form for chips and table cells. */
export const TYPE_SHORT: Record<QuestionType, string> = {
  single: 'One answer',
  multiple: 'Many answers',
  numeric: 'Number',
};

export const DIFFICULTY_LABEL: Record<number, string> = {
  1: 'Very easy',
  2: 'Easy',
  3: 'Medium',
  4: 'Hard',
  5: 'Very hard',
};

export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;
export const MEDIA_NAME =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp|gif)$/;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));

export const optionSchema = z.object({
  text: z.string().trim().min(1, 'Every option needs English text.').max(2000),
  text_ta: optionalText(2000),
  correct: z.boolean(),
});
export type QuestionOption = z.infer<typeof optionSchema>;

const numberish = z
  .union([z.number(), z.string().trim()])
  .nullish()
  .transform((v, ctx) => {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v === 'number') return v;
    if (/^-?\d+,\d+$/.test(v)) {
      ctx.addIssue({ code: 'custom', message: 'Use a dot for decimals, for example 0.5.' });
      return z.NEVER;
    }
    if (!/^-?\d+(\.\d+)?$/.test(v)) {
      ctx.addIssue({ code: 'custom', message: 'Enter a number.' });
      return z.NEVER;
    }
    return Number(v);
  });

export const questionPayloadSchema = z
  .object({
    type: z.enum(QUESTION_TYPES),
    subject_id: z.guid('Choose a subject.'),
    topic_id: z
      .guid()
      .nullish()
      .transform((v) => v ?? null),
    difficulty: z
      .number()
      .int()
      .min(1)
      .max(5)
      .nullish()
      .transform((v) => v ?? null),
    tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
    source: optionalText(200),
    category_ids: z.array(z.guid()).max(30).default([]),
    stem: z.string().trim().min(1, 'The English question text is required.').max(10000),
    stem_ta: optionalText(10000),
    explanation: optionalText(10000),
    explanation_ta: optionalText(10000),
    media: z.array(z.string().regex(MEDIA_NAME)).max(10).default([]),
    fixed_option_order: z.boolean().default(false),
    options: z.array(optionSchema).max(MAX_OPTIONS).default([]),
    numeric_min: numberish,
    numeric_max: numberish,
  })
  .superRefine((q, ctx) => {
    const issue = (message: string, path: string) => ctx.addIssue({ code: 'custom', message, path: [path] });
    if (q.type === 'numeric') {
      if (q.numeric_min === null && q.numeric_max === null) issue('Enter the correct answer.', 'numeric_min');
      else if (q.numeric_min !== null && q.numeric_max !== null && q.numeric_min > q.numeric_max)
        issue('The lowest accepted answer must not be above the highest.', 'numeric_max');
      return;
    }
    if (q.options.length < MIN_OPTIONS) issue(`Add at least ${MIN_OPTIONS} options.`, 'options');
    const correct = q.options.filter((o) => o.correct).length;
    if (q.type === 'single' && correct !== 1) issue('Mark exactly one option as correct.', 'options');
    if (q.type === 'multiple' && correct < 1) issue('Mark at least one option as correct.', 'options');
  });

export type QuestionPayload = z.input<typeof questionPayloadSchema>;
export type CleanQuestionPayload = z.output<typeof questionPayloadSchema>;
export type OptionInput = NonNullable<QuestionPayload['options']>[number];

/**
 * Drop what the chosen type doesn't use before validating: a numeric question still holds the editor's
 * blank option rows, and those must not block saving.
 */
export function forValidation(input: unknown): unknown {
  if (!input || typeof input !== 'object') return input;
  const q = input as Record<string, unknown>;
  return q.type === 'numeric' ? { ...q, options: [] } : { ...q, numeric_min: null, numeric_max: null };
}

/** The RPC wants numeric fields only for numeric questions and options only for the others. */
export function toRpcPayload(q: CleanQuestionPayload): CleanQuestionPayload {
  return q.type === 'numeric'
    ? { ...q, options: [], fixed_option_order: false }
    : { ...q, numeric_min: null, numeric_max: null };
}

export function emptyQuestion(subjectId = ''): QuestionPayload {
  return {
    type: 'single',
    subject_id: subjectId,
    topic_id: null,
    difficulty: null,
    tags: [],
    source: null,
    category_ids: [],
    stem: '',
    stem_ta: null,
    explanation: null,
    explanation_ta: null,
    media: [],
    fixed_option_order: false,
    options: [
      { text: '', text_ta: null, correct: true },
      { text: '', text_ta: null, correct: false },
      { text: '', text_ta: null, correct: false },
      { text: '', text_ta: null, correct: false },
    ],
    numeric_min: null,
    numeric_max: null,
  };
}

/** How much of a question has Tamil text, as the editor's "தமிழ் · 2 of 6" counter shows it (QB-15). */
export function tamilProgress(q: QuestionPayload): { filled: number; total: number } {
  const fields: [string | null | undefined, string | null | undefined][] = [
    [q.stem, q.stem_ta],
    ...(q.type === 'numeric'
      ? []
      : (q.options ?? []).map((o) => [o.text, o.text_ta] as [string, string | null | undefined])),
    [q.explanation, q.explanation_ta],
  ];
  const present = fields.filter(([en]) => en && en.trim());
  return { filled: present.filter(([, ta]) => ta && ta.trim()).length, total: present.length };
}
