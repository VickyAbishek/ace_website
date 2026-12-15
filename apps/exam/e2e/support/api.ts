import { PASSWORD, USERS, type SeededRole } from './users';

/**
 * Talks to the local Supabase API as a seeded person, exactly as the browser would (public key + their JWT).
 * E2E flows that take a test need a fresh one each, since a student gets one attempt per test.
 */

function env() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
  return { url, key };
}

const tokens = new Map<SeededRole, string>();

async function tokenFor(role: SeededRole): Promise<string> {
  const cached = tokens.get(role);
  if (cached) return cached;
  const { url, key } = env();
  const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: USERS[role], password: PASSWORD }),
  });
  if (!res.ok) throw new Error(`sign-in failed for ${role}: ${res.status}`);
  const token = ((await res.json()) as { access_token: string }).access_token;
  tokens.set(role, token);
  return token;
}

/** Call a public RPC as a seeded person; throws with the RPC's code on error. */
export async function rpc<T = Record<string, unknown>>(
  role: SeededRole,
  fn: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  const { url, key } = env();
  const res = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${await tokenFor(role)}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  });
  const body = (await res.json()) as unknown;
  if (!res.ok) throw new Error(`${fn}: ${(body as { message?: string }).message ?? res.status}`);
  return body as T;
}

const MATHS = '00000000-0000-4000-c000-0000000000c1';
const STUDENT_QUERY: Partial<Record<SeededRole, string>> = { student: 'student.s1' };

export interface FreshTest {
  id: string;
  title: string;
}

/**
 * A published test owned by t1, assigned to the given students, open in a few seconds.
 * `questions` picks that many of t1's questions; `answerNotKnown` turns on the TNPSC option E.
 */
export async function freshTest(opts: {
  title: string;
  students: SeededRole[];
  questions?: number;
  durationMinutes?: number;
  answerNotKnown?: boolean;
  sections?: number;
  /** Close the window this many seconds after it opens (default: 3 hours), for flows that evaluate. */
  closesInSeconds?: number;
  /** Put the bank question whose text matches this first (lowest Q-number wins), e.g. the bilingual seed question. */
  include?: string;
}): Promise<FreshTest> {
  const created = await rpc<{ test_id: string }>('teacher', 'create_test', {
    p_details: { title: opts.title },
  });
  const picked = await rpc<{ questions: { question_id: string }[] }>('teacher', 'pick_questions', {
    p_request: {
      count: opts.questions ?? 4,
      avoid_recent_days: null,
      avoid_seen: false,
      test_id: created.test_id,
      filters: { subject_id: MATHS, type: 'single' }, // seeded questions, not other runs' leftovers
    },
  });
  let ids = picked.questions.map((q) => q.question_id);
  if (opts.include) {
    const found = await rpc<{ rows: { id: string; number: number }[] }>('teacher', 'search_questions', {
      p_filters: { q: opts.include },
    });
    const first = [...found.rows].sort((x, y) => x.number - y.number)[0];
    if (!first) throw new Error(`no question matches ${opts.include}`);
    ids = [first.id, ...ids.filter((id) => id !== first.id)].slice(0, Math.max(ids.length, 1));
  }
  const parts = opts.sections ?? 1;
  const per = Math.ceil(ids.length / parts);
  const sections = Array.from({ length: parts }, (_, s) => ({
    title: parts > 1 ? `Part ${s + 1}` : 'Section 1',
    items: ids.slice(s * per, (s + 1) * per).map((question_id) => ({ question_id })),
  }));
  const opensAt = new Date(Date.now() + 4000);
  await rpc('teacher', 'save_test_draft', {
    p_test_id: created.test_id,
    p_draft: {
      duration_minutes: opts.durationMinutes ?? 30,
      opens_at: opensAt.toISOString(),
      closes_at: new Date(
        opts.closesInSeconds ? opensAt.getTime() + opts.closesInSeconds * 1000 : Date.now() + 3 * 3600_000,
      ).toISOString(),
      shuffle_options: false,
      ...(opts.answerNotKnown
        ? {
            marking_preset: 'tnpsc',
            default_marks: 1.5,
            default_negative: 0,
            answer_not_known_option: true,
            blank_penalty: 0.5,
          }
        : {}),
      sections,
    },
  });
  const people: string[] = [];
  for (const role of opts.students) {
    const found = await rpc<{ rows: { id: string; email: string }[] }>(
      'teacher',
      'search_assignable_students',
      {
        p_q: STUDENT_QUERY[role] ?? USERS[role],
      },
    );
    const row = found.rows.find((r) => r.email === USERS[role]);
    if (!row) throw new Error(`no assignable student ${role}`);
    people.push(row.id);
  }
  await rpc('teacher', 'set_test_assignments', {
    p_test_id: created.test_id,
    p_batch_ids: [],
    p_person_ids: people,
  });
  await rpc('teacher', 'publish_test', { p_test_id: created.test_id });
  const wait = opensAt.getTime() - Date.now() + 250;
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  return { id: created.test_id, title: opts.title };
}

/** Read a table through PostgREST as a seeded person (RLS applies), e.g. select('teacher', 'attempt_events', 'attempt_id=eq.…&select=kind'). */
export async function select<T = Record<string, unknown>>(
  role: SeededRole,
  table: string,
  query: string,
): Promise<T[]> {
  const { url, key } = env();
  const res = await fetch(`${url}/rest/v1/${table}?${query}`, {
    headers: { apikey: key, Authorization: `Bearer ${await tokenFor(role)}` },
  });
  if (!res.ok) throw new Error(`select ${table}: ${res.status}`);
  return (await res.json()) as T[];
}

/** Insert one row through PostgREST as a seeded person (RLS applies); returns the inserted row. */
export async function insertRow<T = Record<string, unknown>>(
  role: SeededRole,
  table: string,
  row: Record<string, unknown>,
): Promise<T> {
  const { url, key } = env();
  const res = await fetch(`${url}/rest/v1/${table}`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${await tokenFor(role)}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: JSON.stringify(row),
  });
  if (!res.ok) throw new Error(`insert ${table}: ${res.status}`);
  return ((await res.json()) as T[])[0]!;
}

/**
 * Write and submit an attempt through the API as the student would: `pick(item, index)` returns the option to
 * choose (null leaves it blank). Returns the attempt id.
 */
export async function writeAttempt(
  role: SeededRole,
  testId: string,
  pick: (item: { id: string; options: { id: string }[] }, index: number) => string | null,
): Promise<string> {
  const started = await rpc<{ attempt_id: string; nonce: string }>(role, 'student_start_or_resume', {
    p_test_id: testId,
  });
  const paper = await rpc<{ items: { id: string; options: { id: string }[] }[] }>(role, 'student_get_paper', {
    p_attempt_id: started.attempt_id,
    p_nonce: started.nonce,
  });
  const answers = paper.items.map((item, i) => {
    const choice = pick(item, i);
    return {
      item_id: item.id,
      selected: choice ? [choice] : null,
      numeric: null,
      not_known: false,
      marked: false,
      time_ms: 1000,
    };
  });
  await rpc(role, 'student_save_answers', {
    p_attempt_id: started.attempt_id,
    p_nonce: started.nonce,
    p_answers: answers,
  });
  await rpc(role, 'student_submit', { p_attempt_id: started.attempt_id, p_nonce: started.nonce });
  return started.attempt_id;
}
