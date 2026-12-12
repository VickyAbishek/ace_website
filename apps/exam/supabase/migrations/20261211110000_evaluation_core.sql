-- Phase 5: grading and the visibility rules (PLAN §5 derived rules, §6.7-6.8, §7; TEST-PLAN EVL, REL).
--
-- private.evaluate_attempts is the only grading code. It runs in SQL with numeric arithmetic, for both modes:
-- "Start evaluation" grades a whole test; instant mode grades one attempt as it closes. Nothing here is
-- callable by students, and nothing a student calls returns a score until scores_visible() says so.

-- "Needs re-evaluation": a key, an item status or an attempt changed after grading. Cleared by start_evaluation.
alter table public.tests add column needs_reevaluation boolean not null default false;

-- A corrected key for one item of one test. The question's own key (private.question_keys) is never touched,
-- so other tests and later versions keep it (EVL-10).
create table private.test_item_key_overrides (
  test_item_id uuid primary key references public.test_items (id) on delete cascade,
  correct_option_ids text[],
  numeric_min numeric,
  numeric_max numeric,
  reason text not null check (length(btrim(reason)) between 1 and 300),
  changed_by uuid references public.people (id) on delete restrict,
  changed_at timestamptz not null default now(),
  check (
    (correct_option_ids is not null and cardinality(correct_option_ids) >= 1 and numeric_min is null and numeric_max is null)
    or (correct_option_ids is null and numeric_min is not null and numeric_max is not null and numeric_min <= numeric_max)
  )
);
alter table private.test_item_key_overrides enable row level security;
revoke all on private.test_item_key_overrides from public, anon, authenticated;

-- ---------------------------------------------------------------- the item-status exception to the publish lock
-- Dropping an item or making it a bonus is the one change a published paper allows (PLAN §7). Only
-- set_item_status opens it, by setting ace.item_status_change for its own statement, and only the status column
-- may differ. Nobody has UPDATE on test_items, so the flag matters only inside definer functions.
create or replace function private.test_parts_locked() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_test uuid := case when tg_op = 'DELETE' then old.test_id else new.test_id end;
  v_status public.test_status;
begin
  if tg_op = 'UPDATE' and new.test_id <> old.test_id then
    raise exception using errcode = 'P0001', message = 'TEST_LOCKED', detail = 'test_id';
  end if;
  select t.status into v_status from public.tests t where t.id = v_test;
  if v_status is not null and v_status <> 'draft'
     and not (tg_table_name = 'test_assignments' and tg_op = 'INSERT')
     and not (tg_table_name = 'test_items' and tg_op = 'UPDATE'
              and coalesce(current_setting('ace.item_status_change', true), '') = 'on'
              and (to_jsonb(new) - 'status') = (to_jsonb(old) - 'status')) then
    raise exception using errcode = 'P0001', message = 'TEST_LOCKED', detail = tg_table_name;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

-- ---------------------------------------------------------------- derived rules
-- The latest moment anyone may still be writing: the test's close, every person override's close plus its extra
-- minutes, and every attempt's deadline (which covers reopened attempts). Null when the test never closes.
create function private.latest_close(p_test_id uuid) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select case when t.closes_at is null then null else greatest(
           t.closes_at,
           (select max(coalesce(o.closes_at, t.closes_at) + make_interval(mins => o.extra_minutes))
              from public.test_person_overrides o where o.test_id = t.id),
           (select max(a.deadline_at) from public.attempts a where a.test_id = t.id)) end
    from public.tests t where t.id = p_test_id;
$$;

-- Why a test cannot be evaluated yet, or null when it can (PLAN §5 can_evaluate). Teacher mode waits for the latest
-- close and for every live attempt; an attempt past its deadline and grace does not block, since evaluation closes it
-- first. Instant mode may be (re-)evaluated at any time.
create function private.evaluation_blocker(t public.tests) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_close timestamptz;
  v_live int;
begin
  if t.status <> 'published' then return jsonb_build_object('code', 'INVALID_STATE', 'detail', t.status::text); end if;
  if t.evaluation_mode = 'instant' then return null; end if;
  v_close := private.latest_close(t.id);
  select count(*) into v_live from public.attempts a
   where a.test_id = t.id and a.status = 'in_progress'
     and (a.deadline_at is null or a.deadline_at + private.save_grace() >= now());
  if v_close is null or now() <= v_close or v_live > 0 then
    return jsonb_build_object('code', 'TEST_NOT_CLOSED', 'detail', coalesce(v_close::text, 'open-ended'),
                              'until', v_close, 'writing', v_live);
  end if;
  return null;
end $$;

-- A student may see their score: the attempt is graded, and the test is instant or its results are released.
create function private.scores_visible(a public.attempts, t public.tests) returns boolean
language sql stable set search_path = '' as $$
  select a.status <> 'in_progress' and a.graded_at is not null
     and (t.evaluation_mode = 'instant' or t.results_released_at is not null);
$$;

-- ... and the answers and explanations: the test shows solutions, scores are visible, and nobody can still be
-- writing (so an early finisher cannot pass answers on). Practice shows them right after each submit (REL-08).
create function private.solutions_visible(a public.attempts, t public.tests) returns boolean
language sql stable security definer set search_path = '' as $$
  select t.solutions_visible and private.scores_visible(a, t)
     and (t.mode = 'practice' or coalesce(now() > private.latest_close(t.id), false));
$$;

-- Students see an image while it belongs to their live attempt, or once that attempt's solutions are visible.
create or replace function private.can_view_media(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_staff() or exists (
    select 1
      from public.attempts a
      join public.tests t on t.id = a.test_id
      join public.test_items i on i.test_id = a.test_id
      join public.question_versions v on v.id = i.question_version_id
     where a.person_id = (select private.me())
       and p_name = any (v.media)
       and (a.status = 'in_progress' or private.solutions_visible(a, t)));
$$;

-- ---------------------------------------------------------------- grading
-- Grade the closed attempts of one test (all of them, or the ones listed). Per item (PLAN §5):
--   dropped → excluded from score and max_score; bonus → full marks for everyone;
--   "Answer not known" → 0; blank → −blank_penalty; correct → marks; wrong → −negative_marks.
-- Multi-correct is all-or-nothing; numeric is correct when min ≤ value ≤ max. The key is the item's override if
-- there is one, else the version's key. Re-running is idempotent. Returns how many were graded and, for attempts
-- that already had a score, every change (for the audit log).
create function private.evaluate_attempts(p_test_id uuid, p_attempt_ids uuid[] default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  t public.tests;
  v_graded int;
  v_changed jsonb;
begin
  select * into t from public.tests where id = p_test_id;
  if not found then perform private.fail('NOT_FOUND'); end if;
  -- One grading run per test at a time: a double click waits, then repeats the same work (EVL-05).
  perform pg_advisory_xact_lock(hashtextextended('ace:evaluate:' || p_test_id::text, 0));

  -- Every item the student was given gets a row, so blanks carry their own marks.
  insert into public.attempt_answers (attempt_id, test_item_id, saved_at)
  select a.id, x.item_id, coalesce(a.submitted_at, now())
    from public.attempts a cross join lateral unnest(a.item_order) x(item_id)
   where a.test_id = p_test_id and a.status <> 'in_progress'
     and (p_attempt_ids is null or a.id = any (p_attempt_ids))
  on conflict (attempt_id, test_item_id) do nothing;

  with k as (
    select i.id as item_id, i.status, coalesce(i.marks, t.default_marks) as marks,
           coalesce(i.negative_marks, t.default_negative) as neg, q.type,
           case when o.test_item_id is not null then o.correct_option_ids else qk.correct_option_ids end as ids,
           case when o.test_item_id is not null then o.numeric_min else qk.numeric_min end as nmin,
           case when o.test_item_id is not null then o.numeric_max else qk.numeric_max end as nmax
      from public.test_items i
      join public.questions q on q.id = i.question_id
      left join private.question_keys qk on qk.version_id = i.question_version_id
      left join private.test_item_key_overrides o on o.test_item_id = i.id
     where i.test_id = p_test_id
  ), g as (
    select aa.attempt_id, aa.test_item_id, k.status, k.marks, k.neg, aa.not_known,
           not aa.not_known and coalesce(cardinality(aa.selected_option_ids), 0) = 0 and aa.numeric_value is null as blank,
           case when k.type = 'numeric' then coalesce(aa.numeric_value between k.nmin and k.nmax, false)
                else coalesce(array(select distinct s from unnest(aa.selected_option_ids) s order by 1)
                              = array(select distinct s from unnest(k.ids) s order by 1), false) end as correct,
           aa.test_item_id = any (a.item_order) as given
      from public.attempt_answers aa
      join public.attempts a on a.id = aa.attempt_id
      join k on k.item_id = aa.test_item_id
     where a.test_id = p_test_id and a.status <> 'in_progress'
       and (p_attempt_ids is null or a.id = any (p_attempt_ids))
  )
  update public.attempt_answers aa
     set is_correct = case when not g.given or g.status = 'dropped' or g.blank or g.not_known then null else g.correct end,
         marks_awarded = case
           when not g.given or g.status = 'dropped' then null
           when g.status = 'bonus' then g.marks
           when g.not_known then 0
           when g.blank then -t.blank_penalty
           when g.correct then g.marks
           else -g.neg end
    from g
   where aa.attempt_id = g.attempt_id and aa.test_item_id = g.test_item_id;

  with old as (
    select a.id, a.person_id, a.score
      from public.attempts a
     where a.test_id = p_test_id and a.status <> 'in_progress'
       and (p_attempt_ids is null or a.id = any (p_attempt_ids))
  ), s as (
    select old.id,
           coalesce(sum(aa.marks_awarded) filter (where i.status <> 'dropped'), 0) as score,
           coalesce(sum(coalesce(i.marks, t.default_marks)) filter (where i.status <> 'dropped'), 0) as max_score,
           count(*) filter (where i.status <> 'dropped' and aa.is_correct) as n_correct,
           count(*) filter (where i.status <> 'dropped' and aa.is_correct = false) as n_wrong,
           count(*) filter (where i.status <> 'dropped' and aa.is_correct is null) as n_unanswered
      from old
      join public.attempts a on a.id = old.id
      join public.attempt_answers aa on aa.attempt_id = a.id and aa.test_item_id = any (a.item_order)
      join public.test_items i on i.id = aa.test_item_id
     group by old.id
  ), upd as (
    update public.attempts a
       set score = s.score, max_score = s.max_score, n_correct = s.n_correct, n_wrong = s.n_wrong,
           n_unanswered = s.n_unanswered, graded_at = now()
      from s
     where a.id = s.id
    returning a.id, a.score
  )
  select count(*)::int,
         coalesce(jsonb_agg(jsonb_build_object('attempt_id', upd.id, 'person_id', old.person_id, 'from', old.score, 'to', upd.score))
                  filter (where old.score is not null and old.score is distinct from upd.score), '[]'::jsonb)
    into v_graded, v_changed
    from upd join old on old.id = upd.id;

  return jsonb_build_object('graded', v_graded, 'changed', v_changed);
end $$;

-- ---------------------------------------------------------------- closing attempts, now with instant grading
-- Phase 4's lazy close, plus: an instant-mode attempt is graded the moment it closes (EVL-13).
create or replace function private.my_attempt(p_attempt_id uuid) returns public.attempts
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_student();
  a public.attempts;
begin
  select * into a from public.attempts where id = p_attempt_id and person_id = v_me for update;
  if not found then perform private.fail('NOT_FOUND'); end if;
  if a.status = 'in_progress' and a.deadline_at is not null and a.deadline_at + private.save_grace() < now() then
    update public.attempts set status = 'auto_submitted', submitted_at = now() where id = a.id returning * into a;
    if (select evaluation_mode from public.tests where id = a.test_id) = 'instant' then
      perform private.evaluate_attempts(a.test_id, array[a.id]);
      select * into a from public.attempts where id = a.id;
    end if;
  end if;
  return a;
end $$;

create or replace function private.finalize_expired() returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_ids uuid[];
  r record;
begin
  with closed as (
    update public.attempts
       set status = 'auto_submitted', submitted_at = now()
     where status = 'in_progress' and deadline_at is not null and deadline_at + private.save_grace() < now()
    returning id)
  select coalesce(array_agg(id), '{}') into v_ids from closed;

  for r in
    select a.test_id, array_agg(a.id) as ids
      from public.attempts a join public.tests t on t.id = a.test_id
     where a.id = any (v_ids) and t.evaluation_mode = 'instant'
     group by a.test_id
  loop
    perform private.evaluate_attempts(r.test_id, r.ids);
  end loop;
  return cardinality(v_ids);
end $$;

revoke all on function private.latest_close(uuid), private.evaluation_blocker(public.tests),
  private.scores_visible(public.attempts, public.tests), private.solutions_visible(public.attempts, public.tests),
  private.evaluate_attempts(uuid, uuid[]) from public, anon, authenticated;
