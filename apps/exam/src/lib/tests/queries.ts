import 'server-only';
import { createClient } from '@/lib/supabase/server';
import type { EVALUATION_MODES, Preset, PresetId, QuestionBrief, TEST_MODES, TestPhase } from './draft';

/** Server-side reads for tests. Everything runs as the signed-in user; the RPCs check access again. */

const codeOr = (message: string | undefined, fallback: string) =>
  message && /^[A-Z][A-Z_]+$/.test(message) ? message : fallback;

export interface TestRow {
  id: string;
  title: string;
  description: string | null;
  instructions: string | null;
  owner_id: string;
  owner_name: string | null;
  category_id: string | null;
  category_name: string | null;
  status: 'draft' | 'published' | 'archived';
  phase: TestPhase;
  can_edit: boolean;
  mode: (typeof TEST_MODES)[number];
  duration_minutes: number | null;
  opens_at: string | null;
  closes_at: string | null;
  results_release_at: string | null;
  late_entry_minutes: number | null;
  max_attempts: number | null;
  shuffle_questions: boolean;
  shuffle_options: boolean;
  solutions_visible: boolean;
  evaluation_mode: (typeof EVALUATION_MODES)[number];
  marking_preset: PresetId;
  default_marks: number;
  default_negative: number;
  answer_not_known_option: boolean;
  blank_penalty: number;
  published_at: string | null;
  updated_at: string;
}

export interface TestDetail {
  test: TestRow;
  sections: {
    id: string;
    title: string;
    instructions: string | null;
    items: { id: string; marks: number | null; negative_marks: number | null; question: QuestionBrief }[];
  }[];
  assignments: {
    batches: { id: string; name: string; students: number }[];
    people: { id: string; full_name: string; roll_no: string | null }[];
  };
  overrides: number;
  checklist: { code: string; detail: string }[];
}

export interface TestListRow {
  id: string;
  title: string;
  status: TestRow['status'];
  phase: TestPhase;
  mode: TestRow['mode'];
  opens_at: string | null;
  closes_at: string | null;
  duration_minutes: number | null;
  category: string | null;
  owner_name: string;
  can_edit: boolean;
  items: number;
  total_marks: number;
  batches: string[];
  people: number;
}

export interface PreviewPaper {
  test: Pick<
    TestRow,
    | 'id'
    | 'title'
    | 'instructions'
    | 'mode'
    | 'duration_minutes'
    | 'opens_at'
    | 'closes_at'
    | 'answer_not_known_option'
    | 'blank_penalty'
    | 'shuffle_questions'
    | 'shuffle_options'
  >;
  sections: { id: string; title: string; instructions: string | null }[];
  items: {
    id: string;
    section_id: string;
    type: QuestionBrief['type'];
    stem: string;
    stem_ta: string | null;
    options: { id: string; text: string; text_ta: string | null }[];
    media: string[];
    marks: number;
    negative_marks: number;
  }[];
}

/** numeric(7,3) columns arrive as numbers from jsonb; normalise anything stringly. */
const num = (v: unknown): number => (typeof v === 'number' ? v : Number(v));

export async function loadPresets(): Promise<Preset[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc('marking_presets');
  return ((data as unknown as Preset[] | null) ?? []).map((p) => ({
    ...p,
    marks: num(p.marks),
    negative: num(p.negative),
    blank_penalty: num(p.blank_penalty),
  }));
}

export async function loadBatches(): Promise<{ id: string; name: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase.from('batches').select('id, name').is('archived_at', null).order('name');
  return data ?? [];
}

export async function listTests(filters: {
  status?: string;
  q?: string;
  mine?: boolean;
}): Promise<TestListRow[] | { error: string }> {
  const supabase = await createClient();
  const clean = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== undefined && v !== ''));
  const { data, error } = await supabase.rpc('list_tests', { p_filters: clean });
  if (error || !data) return { error: codeOr(error?.message, 'UNKNOWN') };
  return ((data as unknown as { rows: TestListRow[] }).rows ?? []).map((r) => ({
    ...r,
    total_marks: num(r.total_marks),
  }));
}

export async function getTest(id: string): Promise<TestDetail | { error: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('get_test', { p_test_id: id });
  if (error || !data) return { error: codeOr(error?.message, 'UNKNOWN') };
  const d = data as unknown as TestDetail;
  return {
    ...d,
    test: {
      ...d.test,
      default_marks: num(d.test.default_marks),
      default_negative: num(d.test.default_negative),
      blank_penalty: num(d.test.blank_penalty),
    },
    sections: d.sections.map((s) => ({
      ...s,
      items: s.items.map((i) => ({
        ...i,
        marks: i.marks === null ? null : num(i.marks),
        negative_marks: i.negative_marks === null ? null : num(i.negative_marks),
      })),
    })),
  };
}

export async function previewTest(id: string): Promise<PreviewPaper | { error: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('preview_test', { p_test_id: id });
  if (error || !data) return { error: codeOr(error?.message, 'UNKNOWN') };
  const d = data as unknown as PreviewPaper;
  return {
    ...d,
    items: d.items.map((i) => ({ ...i, marks: num(i.marks), negative_marks: num(i.negative_marks) })),
  };
}
