'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import type { FormState } from '@/components/ui/form-state';
import { actorFor } from '@/lib/auth/session';
import { messageForCode, messageForError } from '@/lib/errors';
import { peopleRowsSchema, type PeopleRow } from '@/lib/people/csv';
import { describeRowError, isUpsertReport, type UpsertReport } from '@/lib/people/row-errors';
import { createClient } from '@/lib/supabase/server';

/**
 * People admin actions (PLAN §8.2). Server Actions are public POST endpoints (SEC-13): each one checks
 * the caller is an active admin and validates its input with zod, and the RPC checks both again.
 */

const FORBIDDEN: FormState = { ok: false, message: messageForCode('FORBIDDEN') };
const INVALID: FormState = { ok: false, message: messageForCode('INVALID_INPUT') };
const DEFAULT_REJECT_REASON =
  'Your account was not approved. Call the ACE office if you think this is a mistake.';

const uuid = z.string().uuid();
const role = z.enum(['student', 'teacher', 'admin']);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

function done(message: string): FormState {
  revalidatePath('/a', 'layout');
  return { ok: true, message };
}

const approveSchema = z.object({
  personId: uuid,
  role,
  batchId: uuid.optional().or(z.literal('').transform(() => undefined)),
});

export async function approvePerson(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await actorFor('admin'))) return FORBIDDEN;
  const parsed = approveSchema.safeParse({
    personId: form.get('personId'),
    role: form.get('role'),
    batchId: form.get('batchId') ?? '',
  });
  if (!parsed.success) return INVALID;
  if (parsed.data.role === 'student' && !parsed.data.batchId)
    return { ok: false, message: 'Choose a batch for this student.' };

  const supabase = await createClient();
  const { error } = await supabase.rpc('admin_approve', {
    p_person_id: parsed.data.personId,
    p_role: parsed.data.role,
    p_batch_ids: parsed.data.batchId ? [parsed.data.batchId] : [],
  });
  return error ? { ok: false, message: messageForError(error) } : done('Approved.');
}

const rejectSchema = z.object({ personId: uuid, reason: optionalText(300) });

export async function rejectPerson(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await actorFor('admin'))) return FORBIDDEN;
  const parsed = rejectSchema.safeParse({
    personId: form.get('personId'),
    reason: form.get('reason') ?? undefined,
  });
  if (!parsed.success) return { ok: false, message: messageForCode('INVALID_REASON') };

  const supabase = await createClient();
  const { error } = await supabase.rpc('admin_reject', {
    p_person_id: parsed.data.personId,
    p_reason: parsed.data.reason ?? DEFAULT_REJECT_REASON,
  });
  return error
    ? { ok: false, message: messageForError(error) }
    : done('Rejected. They will see your message.');
}

const roleSchema = z.object({ personId: uuid, role });

export async function setRole(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await actorFor('admin'))) return FORBIDDEN;
  const parsed = roleSchema.safeParse({ personId: form.get('personId'), role: form.get('role') });
  if (!parsed.success) return INVALID;

  const supabase = await createClient();
  const { error } = await supabase.rpc('admin_set_role', {
    p_person_id: parsed.data.personId,
    p_role: parsed.data.role,
  });
  return error ? { ok: false, message: messageForError(error) } : done('Role saved.');
}

const statusSchema = z.object({
  personId: uuid,
  status: z.enum(['active', 'disabled']),
  reason: optionalText(300),
});

export async function setStatus(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await actorFor('admin'))) return FORBIDDEN;
  const parsed = statusSchema.safeParse({
    personId: form.get('personId'),
    status: form.get('status'),
    reason: form.get('reason') ?? undefined,
  });
  if (!parsed.success) return INVALID;

  const supabase = await createClient();
  const { error } = await supabase.rpc('admin_set_status', {
    p_person_id: parsed.data.personId,
    p_status: parsed.data.status,
    p_reason: parsed.data.reason,
  });
  if (error) return { ok: false, message: messageForError(error) };
  return done(
    parsed.data.status === 'disabled' ? 'Disabled. They are signed out of every page.' : 'Enabled again.',
  );
}

const addSchema = z.object({
  email: z.string().trim().email().max(254),
  full_name: z.string().trim().min(1).max(120),
  roll_no: optionalText(40),
  phone: optionalText(20),
  role: z.enum(['student', 'teacher']),
  batch: optionalText(120),
});

/** Add one person: the CSV upsert with a single row, so the rules are the same. */
export async function addPerson(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await actorFor('admin'))) return FORBIDDEN;
  const parsed = addSchema.safeParse(
    Object.fromEntries(
      ['email', 'full_name', 'roll_no', 'phone', 'role', 'batch'].map((k) => [k, form.get(k) ?? undefined]),
    ),
  );
  if (!parsed.success) return { ok: false, message: 'Enter a valid email and a name.' };
  const { batch, ...rest } = parsed.data;
  const row: PeopleRow = { ...rest, ...(batch ? { batches: [batch] } : {}) };

  const report = await upsert([row], false);
  if ('error' in report) return { ok: false, message: report.error };
  const first = report.rows[0];
  if (!report.committed) {
    return {
      ok: false,
      message: first?.errors.map(describeRowError).join(' ') || messageForCode('INVALID_INPUT'),
    };
  }
  if (first?.action === 'unchanged')
    return { ok: true, message: 'This person is already on the list with these details.' };
  return done(
    first?.action === 'update'
      ? 'This email was already on the list; details updated.'
      : 'Added. They can sign in with Google now.',
  );
}

async function upsert(rows: PeopleRow[], dryRun: boolean): Promise<UpsertReport | { error: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('admin_upsert_people', { p_rows: rows, p_dry_run: dryRun });
  if (error) return { error: messageForError(error) };
  if (!isUpsertReport(data)) return { error: messageForCode(null) };
  return data;
}

/** CSV import, step 1: check every row and report what would happen. Writes nothing. */
export async function previewImport(rows: unknown): Promise<UpsertReport | { error: string }> {
  if (!(await actorFor('admin'))) return { error: messageForCode('FORBIDDEN') };
  const parsed = peopleRowsSchema.safeParse(rows);
  if (!parsed.success) return { error: messageForCode('INVALID_INPUT') };
  return upsert(parsed.data, true);
}

/** CSV import, step 2: write everything, or nothing if any row has an error (ADM-06). */
export async function commitImport(rows: unknown): Promise<UpsertReport | { error: string }> {
  if (!(await actorFor('admin'))) return { error: messageForCode('FORBIDDEN') };
  const parsed = peopleRowsSchema.safeParse(rows);
  if (!parsed.success) return { error: messageForCode('INVALID_INPUT') };
  const report = await upsert(parsed.data, false);
  if (!('error' in report) && report.committed) revalidatePath('/a', 'layout');
  return report;
}
