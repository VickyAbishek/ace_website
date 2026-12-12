import 'server-only';
import { codeOf } from '@/lib/errors';
import { createClient } from '@/lib/supabase/server';

/** Staff reads for evaluation, release and results (PLAN §8.1a, §8.6). The RPCs check access again. */

export type ResultPhase = 'draft' | 'scheduled' | 'open' | 'awaiting' | 'evaluated' | 'released' | 'archived';

export interface ItemKey {
  correct_option_ids: string[] | null;
  numeric_min: number | null;
  numeric_max: number | null;
  overridden: boolean;
  reason?: string;
}

export interface EvaluationItem {
  id: string;
  number: number;
  section: string;
  type: 'single' | 'multiple' | 'numeric';
  stem: string;
  status: 'active' | 'dropped' | 'bonus';
  marks: number | null;
  negative_marks: number | null;
  options: { id: string; text: string }[];
  /** Only for the owner and admins. */
  key: ItemKey | null;
  stats: {
    n: number;
    correct: number;
    skipped: number;
    pct_correct: number | null;
    discrimination: number | null;
  };
  flagged: boolean;
}

export interface Evaluation {
  test: {
    id: string;
    title: string;
    status: 'draft' | 'published' | 'archived';
    mode: 'exam' | 'practice';
    evaluation_mode: 'teacher' | 'instant';
    opens_at: string | null;
    closes_at: string | null;
    latest_close: string | null;
    evaluated_at: string | null;
    evaluation_runs: number;
    needs_reevaluation: boolean;
    evaluated_by_name: string | null;
    results_released_at: string | null;
    solutions_visible: boolean;
    answer_not_known_option: boolean;
    blank_penalty: number;
    result_phase: ResultPhase;
    can_edit: boolean;
  };
  /** Why it cannot be evaluated yet; null when it can. */
  blocker: { code: string; detail: string; until: string | null; writing: number } | null;
  counts: {
    assigned: number;
    not_started: number;
    in_progress: number;
    submitted: number;
    auto_submitted: number;
  };
  summary: {
    graded: number;
    average: number;
    median: number;
    highest: number;
    lowest: number;
    max_score: number;
  } | null;
  items: EvaluationItem[];
  server_now: string;
}

export interface LiveRow {
  person_id: string;
  full_name: string;
  roll_no: string | null;
  attempt_id: string | null;
  attempt_no: number | null;
  started_at: string | null;
  submitted_at: string | null;
  deadline_at: string | null;
  state: 'not_started' | 'in_progress' | 'submitted' | 'auto_submitted';
  answered: number;
  focus_lost: number;
}

export interface StaffDashboard {
  actions: {
    test_id: string;
    title: string;
    phase: ResultPhase;
    kind: 'evaluate' | 'release' | 'reevaluate';
    can_edit: boolean;
    submitted: number;
    sort_at: string | null;
  }[];
  pending_people: number | null;
  live: {
    test_id: string;
    title: string;
    closes_at: string | null;
    in_progress: number;
    submitted: number;
  }[];
  upcoming: { test_id: string; title: string; opens_at: string; closes_at: string | null }[];
  released: { test_id: string; title: string; results_released_at: string }[];
}

export interface ResultsRow {
  id: string;
  title: string;
  mode: 'exam' | 'practice';
  evaluation_mode: 'teacher' | 'instant';
  category: string | null;
  opens_at: string | null;
  closes_at: string | null;
  phase: ResultPhase;
  needs_reevaluation: boolean;
  evaluated_at: string | null;
  results_released_at: string | null;
  batches: string[];
  submitted: number;
  average: number | null;
  max_score: number | null;
}

type Loaded<T> = { data: T; error: null } | { data: null; error: string };

function loaded<T>(data: unknown, error: { code?: string; message?: string } | null): Loaded<T> {
  if (error || data === null) return { data: null, error: codeOf(error) ?? 'UNKNOWN' };
  return { data: data as T, error: null }; // jsonb from the RPC; the shapes above mirror it
}

export async function loadEvaluation(testId: string): Promise<Loaded<Evaluation>> {
  const { data, error } = await (await createClient()).rpc('get_evaluation', { p_test_id: testId });
  return loaded(data, error);
}

export async function loadLiveStatus(testId: string): Promise<Loaded<{ rows: LiveRow[] }>> {
  const { data, error } = await (await createClient()).rpc('test_live_status', { p_test_id: testId });
  return loaded(data, error);
}

export async function loadStaffDashboard(): Promise<Loaded<StaffDashboard>> {
  const { data, error } = await (await createClient()).rpc('staff_dashboard');
  return loaded(data, error);
}

export async function listResults(filters: {
  phase?: string;
  category_id?: string;
  batch_id?: string;
  q?: string;
}): Promise<Loaded<{ rows: ResultsRow[] }>> {
  const clean = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== undefined && v !== ''));
  const { data, error } = await (await createClient()).rpc('list_results', { p_filters: clean });
  return loaded(data, error);
}
