'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { actorFor } from '@/lib/auth/session';
import { messageForCode } from '@/lib/errors';
import { messageForQuestionError } from '@/lib/questions/errors';
import { mediaNamesIn } from '@/lib/questions/media';
import { forValidation, questionPayloadSchema, toRpcPayload } from '@/lib/questions/payload';
import { createClient } from '@/lib/supabase/server';

/**
 * Question bank actions (PLAN §8.3). Server Actions are public endpoints (SEC-13): each checks the caller
 * is active staff and validates input; the RPCs check ownership, keys and versions again.
 */

export type SaveResult =
  | { ok: true; questionId: string; versionNo: number; newVersion: boolean }
  | { ok: false; message: string; fields?: Record<string, string> };

export type SimpleResult = { ok: true; questionId?: string } | { ok: false; message: string };

const FORBIDDEN = { ok: false as const, message: messageForCode('FORBIDDEN') };
const id = z.guid();

function fieldErrors(issues: z.core.$ZodIssue[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join('.') || 'form';
    out[key] ??= issue.message;
  }
  return out;
}

export async function saveQuestion(questionId: string | null, input: unknown): Promise<SaveResult> {
  if (!(await actorFor('staff'))) return FORBIDDEN;
  if (questionId !== null && !id.safeParse(questionId).success)
    return { ok: false, message: messageForCode('INVALID_INPUT') };
  const parsed = questionPayloadSchema.safeParse(forValidation(input));
  if (!parsed.success) {
    const fields = fieldErrors(parsed.error.issues);
    return { ok: false, message: Object.values(fields)[0] ?? messageForCode('INVALID_INPUT'), fields };
  }

  const q = toRpcPayload(parsed.data);
  // The stored media list is what the text actually uses, not what the browser claims.
  const media = mediaNamesIn(
    q.stem,
    q.stem_ta,
    q.explanation,
    q.explanation_ta,
    ...q.options.flatMap((o) => [o.text, o.text_ta]),
  );
  const payload = { ...q, media };

  const supabase = await createClient();
  const { data, error } = questionId
    ? await supabase.rpc('update_question', { p_question_id: questionId, p_payload: payload })
    : await supabase.rpc('create_question', { p_payload: payload });
  if (error || !data) return { ok: false, message: messageForQuestionError(error) };

  const result = data as { question_id: string; version_no: number; new_version?: boolean };
  revalidatePath('/t/questions');
  return {
    ok: true,
    questionId: result.question_id,
    versionNo: result.version_no,
    newVersion: Boolean(result.new_version),
  };
}

export async function duplicateQuestion(questionId: string): Promise<SimpleResult> {
  if (!(await actorFor('staff'))) return FORBIDDEN;
  if (!id.safeParse(questionId).success) return { ok: false, message: messageForCode('INVALID_INPUT') };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('duplicate_question', { p_question_id: questionId });
  if (error || !data) return { ok: false, message: messageForQuestionError(error) };
  revalidatePath('/t/questions');
  return { ok: true, questionId: (data as { question_id: string }).question_id };
}

export async function setQuestionArchived(questionId: string, archived: boolean): Promise<SimpleResult> {
  if (!(await actorFor('staff'))) return FORBIDDEN;
  if (!id.safeParse(questionId).success || typeof archived !== 'boolean') {
    return { ok: false, message: messageForCode('INVALID_INPUT') };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc('set_question_archived', {
    p_question_id: questionId,
    p_archived: archived,
  });
  if (error) return { ok: false, message: messageForQuestionError(error) };
  revalidatePath('/t/questions');
  return { ok: true, questionId };
}
