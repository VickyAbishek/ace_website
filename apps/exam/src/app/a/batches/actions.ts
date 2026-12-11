'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import type { FormState } from '@/components/ui/form-state';
import { actorFor } from '@/lib/auth/session';
import { messageForCode, messageForError } from '@/lib/errors';
import { createClient } from '@/lib/supabase/server';

/** Batch admin (PLAN §8.2). Direct table writes: RLS allows admins only and a trigger audits each change. */

const FORBIDDEN: FormState = { ok: false, message: messageForCode('FORBIDDEN') };
const uuid = z.string().uuid();
const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .or(z.literal('').transform(() => undefined));

const batchSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    categoryId: uuid.optional().or(z.literal('').transform(() => undefined)),
    startsOn: day,
    endsOn: day,
  })
  .refine((b) => !b.startsOn || !b.endsOn || b.endsOn >= b.startsOn, { message: 'ends' });

function readBatch(form: FormData) {
  return batchSchema.safeParse({
    name: form.get('name'),
    categoryId: form.get('categoryId') ?? '',
    startsOn: form.get('startsOn') ?? '',
    endsOn: form.get('endsOn') ?? '',
  });
}

function invalid(error: z.ZodError): FormState {
  const ends = error.issues.some((i) => i.message === 'ends');
  return {
    ok: false,
    message: ends
      ? 'The end date must be on or after the start date.'
      : 'Enter a name of up to 80 characters.',
  };
}

export async function createBatch(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await actorFor('admin'))) return FORBIDDEN;
  const parsed = readBatch(form);
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('batches')
    .insert({
      name: parsed.data.name,
      category_id: parsed.data.categoryId ?? null,
      starts_on: parsed.data.startsOn ?? null,
      ends_on: parsed.data.endsOn ?? null,
    })
    .select('id')
    .single();
  if (error || !data) return { ok: false, message: messageForError(error) };
  revalidatePath('/a/batches');
  redirect(`/a/batches/${data.id}`);
}

export async function updateBatch(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await actorFor('admin'))) return FORBIDDEN;
  const id = uuid.safeParse(form.get('id'));
  const parsed = readBatch(form);
  if (!id.success) return FORBIDDEN;
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase
    .from('batches')
    .update({
      name: parsed.data.name,
      category_id: parsed.data.categoryId ?? null,
      starts_on: parsed.data.startsOn ?? null,
      ends_on: parsed.data.endsOn ?? null,
    })
    .eq('id', id.data);
  if (error) return { ok: false, message: messageForError(error) };
  revalidatePath('/a/batches', 'layout');
  return { ok: true, message: 'Saved.' };
}

export async function setBatchArchived(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await actorFor('admin'))) return FORBIDDEN;
  const id = uuid.safeParse(form.get('id'));
  if (!id.success) return FORBIDDEN;
  const archive = form.get('archive') === 'true';

  const supabase = await createClient();
  const { error } = await supabase
    .from('batches')
    .update({ archived_at: archive ? new Date().toISOString() : null })
    .eq('id', id.data);
  if (error) return { ok: false, message: messageForError(error) };
  revalidatePath('/a/batches', 'layout');
  return { ok: true, message: archive ? 'Archived. Pickers no longer offer this batch.' : 'Restored.' };
}

const memberSchema = z.object({ batchId: uuid, email: z.string().trim().email().max(254) });

export async function addMember(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await actorFor('admin'))) return FORBIDDEN;
  const parsed = memberSchema.safeParse({ batchId: form.get('batchId'), email: form.get('email') });
  if (!parsed.success) return { ok: false, message: 'Enter the email of someone on the People list.' };

  const supabase = await createClient();
  const { data: person } = await supabase
    .from('people')
    .select('id, status')
    .eq('email', parsed.data.email.toLowerCase())
    .maybeSingle();
  if (!person)
    return { ok: false, message: 'Nobody with that email is on the People list. Add them there first.' };
  if (person.status !== 'active')
    return { ok: false, message: 'Approve or enable this person before adding them to a batch.' };

  const { error } = await supabase
    .from('batch_members')
    .insert({ batch_id: parsed.data.batchId, person_id: person.id });
  if (error) {
    return { ok: false, message: error.code === '23505' ? 'Already in this batch.' : messageForError(error) };
  }
  revalidatePath('/a/batches', 'layout');
  return { ok: true, message: 'Added to the batch.' };
}

export async function removeMember(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await actorFor('admin'))) return FORBIDDEN;
  const batchId = uuid.safeParse(form.get('batchId'));
  const personId = uuid.safeParse(form.get('personId'));
  if (!batchId.success || !personId.success) return FORBIDDEN;

  const supabase = await createClient();
  const { error } = await supabase
    .from('batch_members')
    .delete()
    .eq('batch_id', batchId.data)
    .eq('person_id', personId.data);
  if (error) return { ok: false, message: messageForError(error) };
  revalidatePath('/a/batches', 'layout');
  return { ok: true, message: 'Removed from the batch.' };
}
