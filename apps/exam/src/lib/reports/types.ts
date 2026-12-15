import type { ResultPhase } from '@/lib/results/queries';

/** Shapes of the report RPCs' jsonb (PLAN §8.7). Numbers from numeric columns may arrive as strings or numbers. */

type Num = number | string;

export interface ReportHeader {
  id: string;
  title: string;
  mode: 'exam' | 'practice';
  evaluation_mode: 'teacher' | 'instant';
  category: string | null;
  opens_at: string | null;
  closes_at: string | null;
  evaluated_at: string | null;
  needs_reevaluation: boolean;
  results_released_at: string | null;
  result_phase: ResultPhase;
  can_edit: boolean;
  questions: number;
}

export interface SubmissionCounts {
  assigned: number;
  not_started: number;
  in_progress: number;
  submitted: number;
}

export interface ReportStudent {
  rank: number;
  person_id: string;
  full_name: string;
  roll_no: string | null;
  attempt_id: string;
  attempt_no: number;
  status: 'submitted' | 'auto_submitted';
  score: Num;
  max_score: Num;
  percentage: Num | null;
  n_correct: number;
  n_wrong: number;
  n_unanswered: number;
  started_at: string;
  submitted_at: string | null;
  time_ms: number | null;
  focus_lost: number;
  attempts: number;
}

interface ReportBase {
  test: ReportHeader;
  counts: SubmissionCounts;
  server_now: string;
}

/** Before evaluation the RPC returns only the header and counts (RPT-08). */
export type TestReport =
  | (ReportBase & { ready: false })
  | (ReportBase & {
      ready: true;
      summary: {
        attempted: number;
        average: Num;
        median: Num;
        highest: Num;
        lowest: Num;
        max_score: Num;
        average_pct: Num | null;
      };
      histogram: { from_pct: number; to_pct: number; count: number }[];
      sections: { id: string; title: string; average: Num | null; max_score: Num | null }[];
      students: ReportStudent[];
      not_attempted: { person_id: string; full_name: string; roll_no: string | null }[];
    });

export interface ItemReport {
  id: string;
  number: number;
  section: string;
  type: 'single' | 'multiple' | 'numeric';
  stem: string;
  status: 'active' | 'dropped' | 'bonus';
  marks: Num | null;
  negative_marks: Num | null;
  /** Only for the owner and admins. */
  key: {
    correct_option_ids: string[] | null;
    numeric_min: Num | null;
    numeric_max: Num | null;
    overridden: boolean;
  } | null;
  options: { id: string; text: string; count: number }[];
  stats: {
    n: number;
    correct: number;
    wrong: number;
    skipped: number;
    not_known: number;
    pct_correct: Num | null;
    pct_skipped: Num | null;
    discrimination: Num | null;
    avg_time_ms: number | null;
  };
  flagged: boolean;
}

export type ItemsReport = ReportBase & { ready: boolean; items: ItemReport[] };

export interface PersonTestRow {
  test_id: string;
  title: string;
  mode: 'exam' | 'practice';
  phase: ResultPhase;
  opens_at: string | null;
  closes_at: string | null;
  sort_at: string | null;
  attempts: number;
  last_status: 'in_progress' | 'submitted' | 'auto_submitted' | null;
  /** graded: scores ready · pending: written, not evaluated yet · missed: closed with no attempt. */
  state: 'graded' | 'pending' | 'missed';
  score: Num | null;
  max_score: Num | null;
  percentage: Num | null;
  rank: number | null;
  participants: number | null;
  attempt_id: string | null;
}

export interface TopicRow {
  subject: string;
  topic: string | null;
  questions: number;
  correct: number;
  wrong: number;
  skipped: number;
  accuracy: Num | null;
  pct_correct: Num;
}

export interface PersonReport {
  person: {
    id: string;
    full_name: string;
    roll_no: string | null;
    email: string;
    status: 'pending' | 'active' | 'disabled';
    batches: { id: string; name: string }[];
  };
  tests: PersonTestRow[];
  topics: TopicRow[];
  server_now: string;
}

export interface BatchCell {
  answered: number;
  correct: number;
  questions: number;
  accuracy: Num | null;
}

export interface BatchReport {
  batch: {
    id: string;
    name: string;
    starts_on: string | null;
    ends_on: string | null;
    archived_at: string | null;
    category: string | null;
    students: number;
  };
  tests: {
    test_id: string;
    title: string;
    mode: 'exam' | 'practice';
    opens_at: string | null;
    closes_at: string | null;
    phase: ResultPhase;
    ready: boolean;
    submitted: number;
    batch_average: Num | null;
    batch_pct: Num | null;
    all_average: Num | null;
    all_pct: Num | null;
    max_score: Num | null;
  }[];
  heatmap: {
    topics: { key: string; subject: string; topic: string | null; accuracy: Num | null }[];
    rows: {
      person_id: string;
      full_name: string;
      roll_no: string | null;
      cells: Record<string, BatchCell>;
    }[];
  };
  server_now: string;
}

export interface StudentMatch {
  id: string;
  full_name: string;
  roll_no: string | null;
  status: 'pending' | 'active' | 'disabled';
  batches: string[];
}
