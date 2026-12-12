import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { codeOf } from '@/lib/errors';

/** Where a student stands on one test (student_test_state in the database). */
export type StudentTestState = 'upcoming' | 'open' | 'in_progress' | 'submitted' | 'missed';

export interface StudentTest {
  id: string;
  title: string;
  mode: 'exam' | 'practice';
  category: string | null;
  duration_minutes: number | null;
  answer_not_known_option: boolean;
  blank_penalty: number;
  questions: number;
  sections: number;
  total_marks: number;
  state: StudentTestState;
  opens_at: string | null;
  closes_at: string | null;
  late_entry_until: string | null;
  extra_minutes: number;
  attempts_used: number;
  attempts_allowed: number | null;
  live_attempt_id: string | null;
  live_deadline_at: string | null;
  live_answered: number | null;
  last_attempt_id: string | null;
  last_submitted_at: string | null;
  last_status: 'submitted' | 'auto_submitted' | null;
  /** Present only once the student may see the score (released, or instant marking). */
  last_result?: { score: number; max_score: number };
}

export interface TestOverview extends StudentTest {
  instructions: string | null;
  default_marks: number;
  default_negative: number;
  evaluation_mode: 'teacher' | 'instant';
  server_now: string;
}

interface ResultBase {
  attempt_id: string;
  test_id: string;
  test_title: string;
  status: 'in_progress' | 'submitted' | 'auto_submitted';
  submitted_at: string | null;
  questions: number;
  answered: number;
  mode: 'exam' | 'practice';
  server_now: string;
}

export interface ReviewItem {
  number: number;
  item_id: string;
  section_id: string;
  type: 'single' | 'multiple' | 'numeric';
  status: 'active' | 'dropped' | 'bonus';
  stem: string;
  stem_ta: string | null;
  media: string[];
  explanation: string | null;
  explanation_ta: string | null;
  options: { id: string; text: string; text_ta: string | null }[];
  answer: { selected: string[] | null; numeric: string | null; not_known: boolean };
  key: { correct_option_ids: string[] | null; numeric_min: number | null; numeric_max: number | null };
  is_correct: boolean | null;
  marks_awarded: number | null;
  marks: number;
  negative_marks: number;
  time_ms: number;
}

export interface SectionResult {
  id: string;
  title: string;
  score: number;
  max_score: number;
  correct: number;
  wrong: number;
  unanswered: number;
}

/** Before the score is visible the database returns only the base; nothing else exists to leak. */
export type AttemptResult =
  | (ResultBase & { results: 'awaiting' })
  | (ResultBase & {
      results: 'visible';
      score: number;
      max_score: number;
      percentage: number | null;
      n_correct: number;
      n_wrong: number;
      n_unanswered: number;
      accuracy: number | null;
      avg_time_ms: number | null;
      rank: number | null;
      participants: number | null;
      percentile: number | null;
      sections: SectionResult[];
      answer_not_known_option: boolean;
      solutions: 'visible' | 'after_close' | 'off';
      solutions_at: string | null;
      review: ReviewItem[] | null;
    });

type Loaded<T> = { data: T; error: null } | { data: null; error: string };

function loaded<T>(data: unknown, error: { code?: string; message?: string } | null): Loaded<T> {
  if (error) return { data: null, error: codeOf(error) ?? 'UNKNOWN' };
  return { data: data as T, error: null }; // the RPC returns jsonb; its shape is the interface above
}

export async function loadDashboard(): Promise<Loaded<{ tests: StudentTest[]; server_now: string }>> {
  const { data, error } = await (await createClient()).rpc('student_dashboard');
  return loaded(data, error);
}

export async function loadOverview(testId: string): Promise<Loaded<TestOverview>> {
  const { data, error } = await (await createClient()).rpc('student_test_overview', { p_test_id: testId });
  return loaded(data, error);
}

export async function loadResult(attemptId: string): Promise<Loaded<AttemptResult>> {
  const { data, error } = await (await createClient()).rpc('student_get_result', { p_attempt_id: attemptId });
  return loaded(data, error);
}
