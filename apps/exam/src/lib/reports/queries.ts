import 'server-only';
import { codeOf } from '@/lib/errors';
import { createClient } from '@/lib/supabase/server';
import type { BatchReport, ItemsReport, PersonReport, StudentMatch, TestReport } from './types';

/** Staff report reads (PLAN §8.7). Each RPC checks access itself; these only call them as the signed-in user. */

export type Loaded<T> = { data: T; error: null } | { data: null; error: string };

async function call<T>(fn: string, args: Record<string, unknown>): Promise<Loaded<T>> {
  const { data, error } = await (await createClient()).rpc(fn as never, args as never);
  if (error || data === null) return { data: null, error: codeOf(error) ?? 'UNKNOWN' };
  return { data: data as T, error: null }; // jsonb from the RPC; ./types mirrors it
}

export const loadTestReport = (testId: string) => call<TestReport>('report_test', { p_test_id: testId });
export const loadItemsReport = (testId: string) => call<ItemsReport>('report_items', { p_test_id: testId });
export const loadPersonReport = (personId: string) =>
  call<PersonReport>('report_person', { p_person_id: personId });
export const loadBatchReport = (batchId: string) =>
  call<BatchReport>('report_batch', { p_batch_id: batchId });
export const findStudents = (q: string) => call<{ rows: StudentMatch[] }>('find_students', { p_q: q });

/** Batches whose report the caller may open: every batch for admins, their own for teachers (as report_batch). */
export async function loadReportBatches(
  personId: string,
  isAdmin: boolean,
): Promise<{ id: string; name: string; archived_at: string | null }[]> {
  const supabase = await createClient();
  if (isAdmin) {
    const { data } = await supabase.from('batches').select('id, name, archived_at').order('name');
    return data ?? [];
  }
  const { data } = await supabase
    .from('batch_members')
    .select('batches(id, name, archived_at)')
    .eq('person_id', personId);
  return (data ?? [])
    .flatMap((r) => (r.batches ? [r.batches] : []))
    .sort((a, b) => a.name.localeCompare(b.name));
}
