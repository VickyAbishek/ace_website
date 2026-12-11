import 'server-only';
import { createClient } from '@/lib/supabase/server';
import type { QuestionPayload, QuestionType } from './payload';
import { MEDIA_BUCKET } from './upload-image';

/** Only our coded RPC errors reach the page; anything else becomes a generic failure. */
const codeOr = (message: string | undefined, fallback: string) =>
  message && /^[A-Z][A-Z_]+$/.test(message) ? message : fallback;

/** Server-side reads for the question bank. Everything runs as the signed-in user, under RLS. */

const SIGNED_URL_SECONDS = 60 * 60;

export interface Taxonomy {
  subjects: { id: string; name: string }[];
  topics: { id: string; subject_id: string; name: string }[];
  categories: { id: string; name: string; short_name: string | null }[];
}

export async function loadTaxonomy(): Promise<Taxonomy> {
  const supabase = await createClient();
  const [subjects, topics, categories] = await Promise.all([
    supabase.from('subjects').select('id, name').is('archived_at', null).order('name'),
    supabase.from('topics').select('id, subject_id, name').is('archived_at', null).order('name'),
    supabase.from('exam_categories').select('id, name, short_name').is('archived_at', null).order('position'),
  ]);
  return { subjects: subjects.data ?? [], topics: topics.data ?? [], categories: categories.data ?? [] };
}

export interface BankRow {
  id: string;
  number: number;
  type: QuestionType;
  difficulty: number | null;
  tags: string[];
  version_no: number;
  archived: boolean;
  stem: string;
  stem_ta: string | null;
  subject: string;
  topic: string | null;
  owner_name: string;
  mine: boolean;
  can_edit: boolean;
  tamil: 'full' | 'partial' | 'none';
  times_used: number;
  last_used_at: string | null;
}

export interface BankPage {
  total: number;
  page: number;
  page_size: number;
  rows: BankRow[];
}

export interface BankFilters {
  q?: string;
  category_id?: string;
  subject_id?: string;
  topic_id?: string;
  type?: string;
  difficulty?: string;
  tag?: string;
  owner?: string;
  archived?: boolean;
}

export async function searchBank(filters: BankFilters, page: number): Promise<BankPage | { error: string }> {
  const supabase = await createClient();
  const clean = Object.fromEntries(
    Object.entries(filters).filter(([, v]) => v !== undefined && v !== '' && v !== false),
  );
  const { data, error } = await supabase.rpc('search_questions', { p_filters: clean, p_page: page });
  if (error || !data) return { error: codeOr(error?.message, 'UNKNOWN') };
  return data as unknown as BankPage;
}

export interface EditableQuestion {
  question_id: string;
  number: number;
  owner_id: string;
  can_edit: boolean;
  archived: boolean;
  version_no: number;
  in_use: boolean;
  payload: QuestionPayload;
}

export async function loadQuestionForEdit(id: string): Promise<EditableQuestion | { error: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('get_question_for_edit', { p_question_id: id });
  if (error || !data) return { error: error ? codeOr(error.message, 'UNKNOWN') : 'NOT_FOUND' };
  return data as unknown as EditableQuestion;
}

/** Short-lived signed URLs for private media, keyed by object name. Missing objects are left out. */
export async function signMedia(names: string[]): Promise<Record<string, string>> {
  if (names.length === 0) return {};
  const supabase = await createClient();
  const { data } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrls(names, SIGNED_URL_SECONDS);
  const out: Record<string, string> = {};
  for (const d of data ?? []) if (d.path && d.signedUrl) out[d.path] = d.signedUrl;
  return out;
}
