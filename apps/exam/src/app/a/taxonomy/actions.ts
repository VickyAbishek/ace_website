'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import type { FormState } from '@/components/ui/form-state';
import { actorFor } from '@/lib/auth/session';
import { messageForCode, messageForError } from '@/lib/errors';
import { createClient } from '@/lib/supabase/server';

/** Taxonomy admin (PLAN §8.2, ADM-14): admin-only writes via RLS, audited by trigger, archive instead of delete. */

const FORBIDDEN: FormState = { ok: false, message: messageForCode('FORBIDDEN') };
const uuid = z.string().uuid();
const name = z.string().trim().min(1).max(80);
const NAME_ERROR: FormState = { ok: false, message: 'Enter a name of up to 80 characters.' };

function done(message: string): FormState {
  revalidatePath('/a/taxonomy');
  return { ok: true, message };
}

const categorySchema = z.object({
  id: uuid.optional(),
  name,
  shortName: z
    .string()
    .trim()
    .max(20)
    .transform((v) => v || null),
  vertical: z.coerce.number().pipe(z.union([z.literal(4), z.literal(5)])),
});

export async function saveCategory(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await actorFor('admin'))) return FORBIDDEN;
  const parsed = categorySchema.safeParse({
    id: form.get('id') || undefined,
    name: form.get('name'),
    shortName: form.get('shortName') ?? '',
    vertical: form.get('vertical'),
  });
  if (!parsed.success) return NAME_ERROR;
  const { id, shortName, ...rest } = parsed.data;
  const supabase = await createClient();

  if (id) {
    const { error } = await supabase
      .from('exam_categories')
      .update({ ...rest, short_name: shortName })
      .eq('id', id);
    return error ? { ok: false, message: messageForError(error) } : done('Saved.');
  }
  const { data: last } = await supabase
    .from('exam_categories')
    .select('position')
    .order('position', { ascending: false })
    .limit(1);
  const position = (last?.[0]?.position ?? 0) + 10;
  const { error } = await supabase
    .from('exam_categories')
    .insert({ ...rest, short_name: shortName, position });
  return error ? { ok: false, message: messageForError(error) } : done('Category added.');
}

export async function saveSubject(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await actorFor('admin'))) return FORBIDDEN;
  const parsed = z
    .object({ id: uuid.optional(), name })
    .safeParse({ id: form.get('id') || undefined, name: form.get('name') });
  if (!parsed.success) return NAME_ERROR;
  const supabase = await createClient();
  const { error } = parsed.data.id
    ? await supabase.from('subjects').update({ name: parsed.data.name }).eq('id', parsed.data.id)
    : await supabase.from('subjects').insert({ name: parsed.data.name });
  return error
    ? { ok: false, message: messageForError(error) }
    : done(parsed.data.id ? 'Saved.' : 'Subject added.');
}

export async function addTopic(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await actorFor('admin'))) return FORBIDDEN;
  const parsed = z
    .object({ subjectId: uuid, name })
    .safeParse({ subjectId: form.get('subjectId'), name: form.get('name') });
  if (!parsed.success) return NAME_ERROR;
  const supabase = await createClient();
  const { error } = await supabase
    .from('topics')
    .insert({ subject_id: parsed.data.subjectId, name: parsed.data.name });
  return error ? { ok: false, message: messageForError(error) } : done('Topic added.');
}

const archiveSchema = z.object({
  table: z.enum(['exam_categories', 'subjects', 'topics']),
  id: uuid,
  archive: z.enum(['true', 'false']),
});

export async function setArchived(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await actorFor('admin'))) return FORBIDDEN;
  const parsed = archiveSchema.safeParse({
    table: form.get('table'),
    id: form.get('id'),
    archive: form.get('archive'),
  });
  if (!parsed.success) return FORBIDDEN;
  const supabase = await createClient();
  const archivedAt = parsed.data.archive === 'true' ? new Date().toISOString() : null;
  const { error } = await supabase
    .from(parsed.data.table)
    .update({ archived_at: archivedAt })
    .eq('id', parsed.data.id);
  return error
    ? { ok: false, message: messageForError(error) }
    : done(archivedAt ? 'Archived.' : 'Restored.');
}
