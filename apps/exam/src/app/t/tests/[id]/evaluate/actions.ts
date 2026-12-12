'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { actorFor } from '@/lib/auth/session';
import { messageForCode } from '@/lib/errors';
import { messageForTestError } from '@/lib/tests/errors';
import { createClient } from '@/lib/supabase/server';

/**
 * Evaluation and release actions (PLAN §8.6). Each checks the caller is active staff and validates its input;
 * the RPCs check ownership, the test's state and every value again (SEC-13).
 */

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; message: string };

const FORBIDDEN = { ok: false as const, message: messageForCode('FORBIDDEN') };
const INVALID = { ok: false as const, message: messageForCode('INVALID_INPUT') };
const id = z.guid();
const reason = z
  .string()
  .trim()
  .min(1, 'Say why, for the record.')
  .max(300, 'Keep the reason under 300 characters.');

async function staff() {
  return (await actorFor('staff')) !== null;
}

function refresh(testId: string) {
  revalidatePath(`/t/tests/${testId}/evaluate`);
  revalidatePath(`/t/tests/${testId}`);
  revalidatePath('/t');
  revalidatePath('/t/results');
}

async function run(testId: string, fn: string, args: Record<string, unknown>): Promise<ActionResult> {
  const { error } = await (await createClient()).rpc(fn as never, args as never);
  if (error) return { ok: false, message: messageForTestError(error) };
  refresh(testId);
  return { ok: true };
}

export async function startEvaluation(testId: string): Promise<ActionResult> {
  if (!(await staff())) return FORBIDDEN;
  if (!id.safeParse(testId).success) return INVALID;
  return run(testId, 'start_evaluation', { p_test_id: testId });
}

export async function setReleased(testId: string, released: boolean): Promise<ActionResult> {
  if (!(await staff())) return FORBIDDEN;
  if (!id.safeParse(testId).success || typeof released !== 'boolean') return INVALID;
  return run(testId, released ? 'release_results' : 'unrelease_results', { p_test_id: testId });
}

export async function setSolutionsVisible(testId: string, visible: boolean): Promise<ActionResult> {
  if (!(await staff())) return FORBIDDEN;
  if (!id.safeParse(testId).success || typeof visible !== 'boolean') return INVALID;
  return run(testId, 'update_published_test', { p_test_id: testId, p_patch: { solutions_visible: visible } });
}

const keySchema = z.union([
  z.object({ correct_option_ids: z.array(z.string().min(1).max(40)).min(1).max(6) }),
  z.object({ numeric_min: z.coerce.number().finite(), numeric_max: z.coerce.number().finite() }),
  z.null(),
]);

/** A corrected key for this test only, or null to go back to the question's key. */
export async function correctKey(
  testId: string,
  itemId: string,
  key: unknown,
  why: unknown,
): Promise<ActionResult> {
  if (!(await staff())) return FORBIDDEN;
  if (!id.safeParse(testId).success || !id.safeParse(itemId).success) return INVALID;
  const k = keySchema.safeParse(key);
  const r = reason.safeParse(why);
  if (!k.success)
    return { ok: false, message: messageForTestError({ code: 'P0001', message: 'INVALID_KEY' }) };
  if (!r.success)
    return { ok: false, message: r.error.issues[0]?.message ?? messageForCode('INVALID_INPUT') };
  return run(testId, 'correct_item_key', { p_item_id: itemId, p_key: k.data, p_reason: r.data });
}

export async function setItemStatus(
  testId: string,
  itemId: string,
  status: unknown,
  why: unknown,
): Promise<ActionResult> {
  if (!(await staff())) return FORBIDDEN;
  if (!id.safeParse(testId).success || !id.safeParse(itemId).success) return INVALID;
  const s = z.enum(['active', 'dropped', 'bonus']).safeParse(status);
  const r = reason.safeParse(why);
  if (!s.success) return INVALID;
  if (!r.success)
    return { ok: false, message: r.error.issues[0]?.message ?? messageForCode('INVALID_INPUT') };
  return run(testId, 'set_item_status', { p_item_id: itemId, p_status: s.data, p_reason: r.data });
}

export async function reopenAttempt(
  testId: string,
  attemptId: string,
  minutes: unknown,
  why: unknown,
): Promise<ActionResult> {
  if (!(await staff())) return FORBIDDEN;
  if (!id.safeParse(testId).success || !id.safeParse(attemptId).success) return INVALID;
  const m = z.coerce.number().int().min(1).max(600).safeParse(minutes);
  const r = reason.safeParse(why);
  if (!m.success)
    return { ok: false, message: messageForTestError({ code: 'P0001', message: 'INVALID_MINUTES' }) };
  if (!r.success)
    return { ok: false, message: r.error.issues[0]?.message ?? messageForCode('INVALID_INPUT') };
  return run(testId, 'reopen_attempt', {
    p_attempt_id: attemptId,
    p_extra_minutes: m.data,
    p_reason: r.data,
  });
}
