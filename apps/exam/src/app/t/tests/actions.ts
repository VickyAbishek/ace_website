'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { actorFor } from '@/lib/auth/session';
import { messageForCode } from '@/lib/errors';
import type { BankRow } from '@/lib/questions/queries';
import { detailsSchema, rulesSchema, sectionsSchema, type QuestionBrief } from '@/lib/tests/draft';
import { messageForTestError } from '@/lib/tests/errors';
import type { PickResult } from '@/lib/tests/pick';
import { createClient } from '@/lib/supabase/server';

/**
 * Test builder actions (PLAN §8.5). Server Actions are public endpoints (SEC-13): each checks the caller is
 * active staff and validates its input with zod; the RPCs check ownership, the draft state and every value again.
 */

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; message: string };

const FORBIDDEN = { ok: false as const, message: messageForCode('FORBIDDEN') };
const INVALID = { ok: false as const, message: messageForCode('INVALID_INPUT') };
const id = z.guid();
const idList = z.array(z.guid()).max(500);

const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? messageForCode('INVALID_INPUT');

async function staff() {
  return (await actorFor('staff')) !== null;
}

function done(testId?: string) {
  revalidatePath('/t/tests');
  if (testId) revalidatePath(`/t/tests/${testId}`);
}

export async function createTest(input: unknown): Promise<ActionResult<{ testId: string }>> {
  if (!(await staff())) return FORBIDDEN;
  const parsed = detailsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('create_test', { p_details: parsed.data });
  if (error || !data) return { ok: false, message: messageForTestError(error) };
  const testId = (data as { test_id: string }).test_id;
  done(testId);
  return { ok: true, testId };
}

const draftSchema = z.object({
  details: detailsSchema.optional(),
  rules: rulesSchema.optional(),
  sections: sectionsSchema.optional(),
});

/** Save any of the builder's parts. Absent parts are left as they are. */
export async function saveDraft(testId: string, input: unknown): Promise<ActionResult> {
  if (!(await staff())) return FORBIDDEN;
  if (!id.safeParse(testId).success) return INVALID;
  const parsed = draftSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };
  const { details, rules, sections } = parsed.data;
  const payload = { ...details, ...rules, ...(sections ? { sections } : {}) };
  const supabase = await createClient();
  const { error } = await supabase.rpc('save_test_draft', { p_test_id: testId, p_draft: payload });
  if (error) return { ok: false, message: messageForTestError(error) };
  done(testId);
  return { ok: true };
}

export async function setAssignments(
  testId: string,
  batchIds: unknown,
  personIds: unknown,
): Promise<ActionResult> {
  if (!(await staff())) return FORBIDDEN;
  const b = idList.max(50).safeParse(batchIds);
  const p = idList.safeParse(personIds);
  if (!id.safeParse(testId).success || !b.success || !p.success) return INVALID;
  const supabase = await createClient();
  const { error } = await supabase.rpc('set_test_assignments', {
    p_test_id: testId,
    p_batch_ids: b.data,
    p_person_ids: p.data,
  });
  if (error) return { ok: false, message: messageForTestError(error) };
  done(testId);
  return { ok: true };
}

export async function publishTest(testId: string): Promise<ActionResult> {
  if (!(await staff())) return FORBIDDEN;
  if (!id.safeParse(testId).success) return INVALID;
  const supabase = await createClient();
  const { error } = await supabase.rpc('publish_test', { p_test_id: testId });
  if (error) return { ok: false, message: messageForTestError(error) };
  done(testId);
  return { ok: true };
}

const publishedPatch = z
  .object({
    title: detailsSchema.shape.title,
    description: detailsSchema.shape.description,
    instructions: detailsSchema.shape.instructions,
    closes_at: z.iso.datetime({ offset: true, error: 'Enter a valid closing time.' }),
    evaluation_mode: rulesSchema.shape.evaluation_mode,
    solutions_visible: z.boolean(),
    add_batch_ids: idList.max(50),
    add_person_ids: idList,
  })
  .partial()
  .strict();

/** The few changes a published test allows (TST-03). Anything else is refused here and by the database. */
export async function updatePublished(testId: string, patch: unknown): Promise<ActionResult> {
  if (!(await staff())) return FORBIDDEN;
  if (!id.safeParse(testId).success) return INVALID;
  const parsed = publishedPatch.safeParse(patch);
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.rpc('update_published_test', { p_test_id: testId, p_patch: parsed.data });
  if (error) return { ok: false, message: messageForTestError(error) };
  done(testId);
  return { ok: true };
}

export async function deleteTest(testId: string): Promise<ActionResult> {
  if (!(await staff())) return FORBIDDEN;
  if (!id.safeParse(testId).success) return INVALID;
  const supabase = await createClient();
  const { error } = await supabase.rpc('delete_test', { p_test_id: testId });
  if (error) return { ok: false, message: messageForTestError(error) };
  done();
  return { ok: true };
}

export async function setTestArchived(testId: string, archived: boolean): Promise<ActionResult> {
  if (!(await staff())) return FORBIDDEN;
  if (!id.safeParse(testId).success || typeof archived !== 'boolean') return INVALID;
  const supabase = await createClient();
  const { error } = await supabase.rpc('set_test_archived', { p_test_id: testId, p_archived: archived });
  if (error) return { ok: false, message: messageForTestError(error) };
  done(testId);
  return { ok: true };
}

export async function duplicateTest(testId: string): Promise<ActionResult<{ testId: string }>> {
  if (!(await staff())) return FORBIDDEN;
  if (!id.safeParse(testId).success) return INVALID;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('duplicate_test', { p_test_id: testId });
  if (error || !data) return { ok: false, message: messageForTestError(error) };
  const copy = (data as { test_id: string }).test_id;
  done(copy);
  return { ok: true, testId: copy };
}

// ---------------------------------------------------------------- questions for the builder
const pickSchema = z.object({
  test_id: z.guid(),
  count: z.number().int().min(1, 'Pick at least 1.').max(200, 'Pick up to 200 at a time.'),
  avoid_used_days: z.number().int().min(1).max(3650).nullable(),
  avoid_seen: z.boolean(),
  exclude_question_ids: idList,
  filters: z.object({
    subject_id: z.guid().optional(),
    topic_id: z.guid().optional(),
    category_id: z.guid().optional(),
    type: z.enum(['single', 'multiple', 'numeric']).optional(),
    difficulties: z.array(z.number().int().min(1).max(5)).max(5).optional(),
  }),
});

export async function pickQuestions(input: unknown): Promise<ActionResult<{ result: PickResult }>> {
  if (!(await staff())) return FORBIDDEN;
  const parsed = pickSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('pick_questions', { p_request: parsed.data });
  if (error || !data) return { ok: false, message: messageForTestError(error) };
  return { ok: true, result: data as unknown as PickResult };
}

const bankSearchSchema = z.object({
  q: z.string().max(200).optional(),
  subject_id: z.guid().optional(),
  topic_id: z.guid().optional(),
  category_id: z.guid().optional(),
  type: z.enum(['single', 'multiple', 'numeric']).optional(),
  difficulty: z
    .string()
    .regex(/^[1-5]$/)
    .optional(),
  page: z.number().int().min(1).max(10000),
});

/** The bank, as the builder's "pick by hand" panel lists it (no keys: search_questions never returns them). */
export async function searchBankForTest(
  input: unknown,
): Promise<ActionResult<{ total: number; rows: QuestionBrief[] }>> {
  if (!(await staff())) return FORBIDDEN;
  const parsed = bankSearchSchema.safeParse(input);
  if (!parsed.success) return INVALID;
  const { page, ...filters } = parsed.data;
  const clean = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('search_questions', { p_filters: clean, p_page: page });
  if (error || !data) return { ok: false, message: messageForTestError(error) };
  const res = data as unknown as { total: number; rows: BankRow[] };
  return {
    ok: true,
    total: res.total,
    rows: res.rows.map((r) => ({
      question_id: r.id,
      number: r.number,
      type: r.type,
      difficulty: r.difficulty,
      stem: r.stem,
      has_tamil: r.tamil !== 'none',
      subject: r.subject,
      topic: r.topic,
      archived: r.archived,
      version_no: r.version_no,
      current_version_no: r.version_no,
      times_used: r.times_used,
      last_used_at: r.last_used_at,
    })),
  };
}

// ---------------------------------------------------------------- students and overrides
export interface StudentHit {
  id: string;
  full_name: string;
  roll_no: string | null;
  email: string;
  batches: string[];
}

export async function searchStudents(q: string): Promise<ActionResult<{ rows: StudentHit[] }>> {
  if (!(await staff())) return FORBIDDEN;
  if (typeof q !== 'string' || q.length > 100) return INVALID;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('search_assignable_students', { p_q: q });
  if (error || !data) return { ok: false, message: messageForTestError(error) };
  return { ok: true, rows: (data as unknown as { rows: StudentHit[] }).rows };
}

export interface Assignee {
  id: string;
  full_name: string;
  roll_no: string | null;
  via: string[];
  override: {
    opens_at: string | null;
    closes_at: string | null;
    extra_minutes: number;
    extra_attempts: number;
    reason: string;
    changed_at: string;
  } | null;
}

export async function loadAssignees(testId: string): Promise<ActionResult<{ rows: Assignee[] }>> {
  if (!(await staff())) return FORBIDDEN;
  if (!id.safeParse(testId).success) return INVALID;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('test_assignees', { p_test_id: testId });
  if (error || !data) return { ok: false, message: messageForTestError(error) };
  return { ok: true, rows: (data as unknown as { rows: Assignee[] }).rows };
}

const overrideSchema = z.object({
  opens_at: z.iso.datetime({ offset: true, error: 'Enter a valid opening time.' }).nullable(),
  closes_at: z.iso.datetime({ offset: true, error: 'Enter a valid closing time.' }).nullable(),
  extra_minutes: z
    .number()
    .int()
    .min(0, 'Extra time must be 0 to 1,440 minutes.')
    .max(1440, 'Extra time must be 0 to 1,440 minutes.'),
  extra_attempts: z
    .number()
    .int()
    .min(0, 'Extra attempts must be 0 to 20.')
    .max(20, 'Extra attempts must be 0 to 20.'),
  reason: z
    .string()
    .trim()
    .min(1, 'Say why, for the record.')
    .max(300, 'Keep the reason under 300 characters.'),
});

export async function setOverride(testId: string, personId: string, input: unknown): Promise<ActionResult> {
  if (!(await staff())) return FORBIDDEN;
  if (!id.safeParse(testId).success || !id.safeParse(personId).success) return INVALID;
  const parsed = overrideSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.rpc('set_person_override', {
    p_test_id: testId,
    p_person_id: personId,
    p_override: parsed.data,
  });
  if (error) return { ok: false, message: messageForTestError(error) };
  done(testId);
  return { ok: true };
}

export async function clearOverride(testId: string, personId: string): Promise<ActionResult> {
  if (!(await staff())) return FORBIDDEN;
  if (!id.safeParse(testId).success || !id.safeParse(personId).success) return INVALID;
  const supabase = await createClient();
  const { error } = await supabase.rpc('clear_person_override', { p_test_id: testId, p_person_id: personId });
  if (error) return { ok: false, message: messageForTestError(error) };
  done(testId);
  return { ok: true };
}
