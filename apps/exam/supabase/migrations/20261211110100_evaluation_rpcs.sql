-- Phase 5: evaluation, key correction, release, and results for students and staff (PLAN §7, §8.1a, §8.6, §8.8;
-- TEST-PLAN EVL, REL, SEC-15..19). Owner-or-admin actions use lock_editable_test, which also serialises them per test.

-- ---------------------------------------------------------------- helpers

-- Where a published test stands for results: open, awaiting (closed and not evaluated, or needing a re-run),
-- evaluated (not released) or released. Instant tests release each result as it is graded.
create function private.result_phase(t public.tests) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when t.status = 'draft' then 'draft'
    when t.status = 'archived' then 'archived'
    when t.opens_at > now() then 'scheduled'
    when private.evaluation_blocker(t) is not null and t.evaluation_mode = 'teacher' then 'open'
    when t.evaluation_mode = 'instant' then
      case when coalesce(now() > private.latest_close(t.id), false) then 'released' else 'open' end
    when t.evaluated_at is null or t.needs_reevaluation then 'awaiting'
    when t.results_released_at is null then 'evaluated'
    else 'released' end;
$$;

-- The first completed, graded attempt of each person: the one ranks and reports use (PLAN §5).
create function private.first_attempts(p_test_id uuid) returns setof public.attempts
language sql stable security definer set search_path = '' as $$
  select distinct on (a.person_id) a.*
    from public.attempts a
   where a.test_id = p_test_id and a.status <> 'in_progress' and a.graded_at is not null
   order by a.person_id, a.attempt_no;
$$;

-- Per item, over first attempts: how many took it, got it right, skipped it, and the discrimination index
-- (share correct in the top 27% minus the bottom 27% by score). Flags "check key?" below 20% correct or when
-- the index is negative (PLAN §8.7). Phase 6's item analysis builds on this.
create function private.item_stats(p_test_id uuid)
returns table (item_id uuid, n int, correct int, skipped int, pct_correct numeric, discrimination numeric, flagged boolean)
language sql stable security definer set search_path = '' as $$
  with f as (select * from private.first_attempts(p_test_id)),
  ranked as (
    select f.id, row_number() over (order by f.score desc, f.id) as hi, row_number() over (order by f.score asc, f.id) as lo,
           count(*) over () as n
      from f),
  g as (select greatest(1, round(max(n) * 0.27))::int as size, max(n)::int as n from ranked),
  per as (
    select aa.test_item_id,
           count(*)::int as n,
           count(*) filter (where aa.is_correct)::int as correct,
           count(*) filter (where aa.is_correct is null)::int as skipped,
           avg(case when aa.is_correct then 1.0 else 0 end) filter (where r.hi <= g.size) as top,
           avg(case when aa.is_correct then 1.0 else 0 end) filter (where r.lo <= g.size) as bottom
      from ranked r cross join g
      join public.attempt_answers aa on aa.attempt_id = r.id
     group by aa.test_item_id)
  select i.id, coalesce(per.n, 0), coalesce(per.correct, 0), coalesce(per.skipped, 0),
         case when per.n > 0 then round(100.0 * per.correct / per.n, 1) end,
         case when (select n from g) >= 2 then round(per.top - per.bottom, 3) end,
         i.status = 'active' and per.n > 0
           and (100.0 * per.correct / per.n < 20 or ((select n from g) >= 2 and per.top - per.bottom < 0))
    from public.test_items i left join per on per.test_item_id = i.id
   where i.test_id = p_test_id;
$$;

-- An item's effective key, for staff screens: the override if any, else the version's key.
create function private.item_key(p_item_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when o.test_item_id is not null
           then jsonb_build_object('correct_option_ids', o.correct_option_ids, 'numeric_min', o.numeric_min,
                                   'numeric_max', o.numeric_max, 'overridden', true, 'reason', o.reason)
           else jsonb_build_object('correct_option_ids', k.correct_option_ids, 'numeric_min', k.numeric_min,
                                   'numeric_max', k.numeric_max, 'overridden', false) end
    from public.test_items i
    left join private.question_keys k on k.version_id = i.question_version_id
    left join private.test_item_key_overrides o on o.test_item_id = i.id
   where i.id = p_item_id;
$$;

-- Flag a test for re-evaluation once anything graded exists.
create function private.mark_stale(p_test_id uuid) returns boolean
language sql security definer set search_path = '' as $$
  update public.tests set needs_reevaluation = true
   where id = p_test_id and exists (select 1 from public.attempts a where a.test_id = p_test_id and a.graded_at is not null)
  returning true;
$$;

-- ---------------------------------------------------------------- staff: evaluation

-- Start evaluation (EVL-02..05): owner or admin; teacher mode waits for the latest close. Closes stragglers, grades
-- every completed attempt, records the run and audits score changes. Running it again is the re-evaluation.
create function public.start_evaluation(p_test_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  t public.tests := private.lock_editable_test(p_test_id, v_me);
  v_finalised int;
  v_block jsonb;
  v_res jsonb;
begin
  v_finalised := private.finalize_expired();
  v_block := private.evaluation_blocker(t);
  if v_block is not null then perform private.fail(v_block ->> 'code', v_block ->> 'detail'); end if;

  v_res := private.evaluate_attempts(t.id, null);
  update public.tests
     set evaluated_at = now(), evaluated_by = v_me, evaluation_runs = evaluation_runs + 1, needs_reevaluation = false
   where id = t.id returning * into t;
  perform private.audit(v_me, 'TEST_EVALUATED', 'tests', t.id, jsonb_build_object(
    'run', t.evaluation_runs, 'graded', v_res -> 'graded', 'closed_late_attempts', v_finalised,
    'changed_count', jsonb_array_length(v_res -> 'changed'),
    'changed', (select coalesce(jsonb_agg(c), '[]'::jsonb) from (
                  select c from jsonb_array_elements(v_res -> 'changed') c limit 500) x)));
  return jsonb_build_object('test_id', t.id, 'run', t.evaluation_runs, 'graded', v_res -> 'graded',
                            'changed', jsonb_array_length(v_res -> 'changed'), 'evaluated_at', t.evaluated_at,
                            'server_now', now());
end $$;

-- Correct one item's key for this test only (EVL-10). p_key: { correct_option_ids: [...] } or
-- { numeric_min, numeric_max }; null puts the question's own key back. Flags the test for re-evaluation.
create function public.correct_item_key(p_item_id uuid, p_key jsonb, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  i public.test_items;
  t public.tests;
  v public.question_versions;
  v_type public.question_type;
  v_reason text := nullif(btrim(p_reason), '');
  v_old jsonb;
  v_ids text[];
  v_min numeric;
  v_max numeric;
  v_stale boolean;
begin
  select * into i from public.test_items where id = p_item_id;
  if not found then perform private.fail('NOT_FOUND'); end if;
  t := private.lock_editable_test(i.test_id, v_me);
  if t.status = 'draft' then perform private.fail('INVALID_STATE', 'draft'); end if;
  if v_reason is null or length(v_reason) > 300 then perform private.fail('REASON_REQUIRED'); end if;
  select * into v from public.question_versions where id = i.question_version_id;
  select type into v_type from public.questions where id = i.question_id;
  v_old := private.item_key(i.id);

  if p_key is null or jsonb_typeof(p_key) = 'null' then
    delete from private.test_item_key_overrides where test_item_id = i.id;
  else
    if jsonb_typeof(p_key) <> 'object' then perform private.fail('INVALID_KEY'); end if;
    if v_type = 'numeric' then
      begin
        v_min := (p_key ->> 'numeric_min')::numeric;
        v_max := (p_key ->> 'numeric_max')::numeric;
      exception when invalid_text_representation then perform private.fail('INVALID_KEY');
      end;
      if v_min is null or v_max is null or v_min > v_max then perform private.fail('INVALID_KEY'); end if;
    else
      if jsonb_typeof(p_key -> 'correct_option_ids') <> 'array' then perform private.fail('INVALID_KEY'); end if;
      v_ids := array(select distinct x from jsonb_array_elements_text(p_key -> 'correct_option_ids') x order by 1);
      if cardinality(v_ids) = 0 or (v_type = 'single' and cardinality(v_ids) <> 1)
         or exists (select 1 from unnest(v_ids) x
                     where not exists (select 1 from jsonb_array_elements(v.options) o where o ->> 'id' = x)) then
        perform private.fail('INVALID_KEY');
      end if;
    end if;
    insert into private.test_item_key_overrides (test_item_id, correct_option_ids, numeric_min, numeric_max, reason, changed_by)
    values (i.id, v_ids, v_min, v_max, v_reason, v_me)
    on conflict (test_item_id) do update
       set correct_option_ids = excluded.correct_option_ids, numeric_min = excluded.numeric_min,
           numeric_max = excluded.numeric_max, reason = excluded.reason, changed_by = excluded.changed_by,
           changed_at = now();
  end if;

  v_stale := coalesce(private.mark_stale(t.id), false);
  perform private.audit(v_me, 'ITEM_KEY_CORRECTED', 'test_items', i.id, jsonb_build_object(
    'test_id', t.id, 'reason', v_reason, 'from', v_old, 'to', private.item_key(i.id)));
  return jsonb_build_object('item_id', i.id, 'key', private.item_key(i.id), 'needs_reevaluation', v_stale,
                            'server_now', now());
end $$;

-- Drop an item (it counts for nobody) or make it a bonus (full marks for everyone), or back to active (EVL-09).
create function public.set_item_status(p_item_id uuid, p_status text, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  i public.test_items;
  t public.tests;
  v_reason text := nullif(btrim(p_reason), '');
  v_stale boolean;
begin
  select * into i from public.test_items where id = p_item_id;
  if not found then perform private.fail('NOT_FOUND'); end if;
  t := private.lock_editable_test(i.test_id, v_me);
  if t.status = 'draft' then perform private.fail('INVALID_STATE', 'draft'); end if;
  if p_status is null or p_status not in ('active', 'dropped', 'bonus') then perform private.fail('INVALID_INPUT'); end if;
  if v_reason is null or length(v_reason) > 300 then perform private.fail('REASON_REQUIRED'); end if;
  if i.status::text = p_status then
    return jsonb_build_object('item_id', i.id, 'status', i.status, 'needs_reevaluation', t.needs_reevaluation, 'server_now', now());
  end if;

  perform set_config('ace.item_status_change', 'on', true);
  update public.test_items set status = p_status::public.item_status where id = i.id;
  perform set_config('ace.item_status_change', 'off', true);

  v_stale := coalesce(private.mark_stale(t.id), false);
  perform private.audit(v_me, 'ITEM_STATUS_CHANGED', 'test_items', i.id, jsonb_build_object(
    'test_id', t.id, 'from', i.status, 'to', p_status, 'reason', v_reason));
  return jsonb_build_object('item_id', i.id, 'status', p_status, 'needs_reevaluation', v_stale, 'server_now', now());
end $$;

-- Release (REL-02): refused until evaluated and while a re-run is due. Unrelease hides scores again.
create function public.release_results(p_test_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  t public.tests := private.lock_editable_test(p_test_id, v_me);
begin
  if t.status <> 'published' then perform private.fail('INVALID_STATE', t.status::text); end if;
  if t.evaluated_at is null then perform private.fail('NOT_EVALUATED'); end if;
  if t.needs_reevaluation then perform private.fail('NOT_EVALUATED', 'needs re-evaluation'); end if;
  update public.tests set results_released_at = coalesce(results_released_at, now()) where id = t.id returning * into t;
  perform private.audit(v_me, 'RESULTS_RELEASED', 'tests', t.id, jsonb_build_object('solutions_visible', t.solutions_visible));
  return jsonb_build_object('test_id', t.id, 'results_released_at', t.results_released_at, 'server_now', now());
end $$;

create function public.unrelease_results(p_test_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  t public.tests := private.lock_editable_test(p_test_id, v_me);
begin
  if t.results_released_at is not null then
    update public.tests set results_released_at = null where id = t.id;
    perform private.audit(v_me, 'RESULTS_UNRELEASED', 'tests', t.id, jsonb_build_object('was', t.results_released_at));
  end if;
  return jsonb_build_object('test_id', t.id, 'results_released_at', null, 'server_now', now());
end $$;

-- Give a student more time after their attempt closed (network failure, illness): back to in progress with a new
-- deadline, answers kept, grade cleared (EVL-14). Owner or admin, with a reason; audited.
create function public.reopen_attempt(p_attempt_id uuid, p_extra_minutes int, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  a public.attempts;
  t public.tests;
  v_reason text := nullif(btrim(p_reason), '');
begin
  select * into a from public.attempts where id = p_attempt_id;
  if not found then perform private.fail('NOT_FOUND'); end if;
  t := private.lock_editable_test(a.test_id, v_me);
  select * into a from public.attempts where id = p_attempt_id for update;
  if p_extra_minutes is null or p_extra_minutes not between 1 and 600 then perform private.fail('INVALID_MINUTES'); end if;
  if v_reason is null or length(v_reason) > 300 then perform private.fail('REASON_REQUIRED'); end if;
  if a.status = 'in_progress' then perform private.fail('INVALID_STATE', 'in_progress'); end if;
  if exists (select 1 from public.attempts x where x.test_id = a.test_id and x.person_id = a.person_id
               and x.status = 'in_progress') then
    perform private.fail('ATTEMPT_IN_PROGRESS');
  end if;

  update public.attempts
     set status = 'in_progress', submitted_at = null, deadline_at = now() + make_interval(mins => p_extra_minutes),
         session_nonce = gen_random_uuid(), score = null, max_score = null, n_correct = null, n_wrong = null,
         n_unanswered = null, graded_at = null
   where id = a.id returning * into a;
  update public.attempt_answers set is_correct = null, marks_awarded = null where attempt_id = a.id;
  if t.evaluated_at is not null then update public.tests set needs_reevaluation = true where id = t.id; end if;
  perform private.audit(v_me, 'ATTEMPT_REOPENED', 'attempts', a.id, jsonb_build_object(
    'test_id', t.id, 'person_id', a.person_id, 'extra_minutes', p_extra_minutes, 'reason', v_reason,
    'deadline_at', a.deadline_at));
  return jsonb_build_object('attempt_id', a.id, 'deadline_at', a.deadline_at, 'server_now', now());
end $$;

-- During the window (PLAN §7): who has not started, who is writing, who has submitted. No scores.
create function public.test_live_status(p_test_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := private.require_staff();
begin
  if not private.can_read_test(p_test_id) then perform private.fail('NOT_FOUND'); end if;
  return jsonb_build_object('rows', coalesce((
    select jsonb_agg(r order by r.state_order, r.full_name) from (
      select p.id as person_id, p.full_name, p.roll_no, l.id as attempt_id, l.attempt_no, l.started_at, l.submitted_at,
             l.deadline_at,
             coalesce(l.status::text, 'not_started') as state,
             case coalesce(l.status::text, 'not_started') when 'in_progress' then 1 when 'not_started' then 2 else 3 end
               as state_order,
             (select count(*) from public.attempt_answers aa where aa.attempt_id = l.id
               and (aa.not_known or coalesce(cardinality(aa.selected_option_ids), 0) > 0 or aa.numeric_value is not null))::int
               as answered,
             (select count(*) from public.attempt_events e where e.attempt_id = l.id and e.kind = 'focus_lost')::int
               as focus_lost
        from public.people p
        left join lateral (select * from public.attempts a where a.test_id = p_test_id and a.person_id = p.id
                            order by a.attempt_no desc limit 1) l on true
       where p.role = 'student' and private.is_assigned(p_test_id, p.id)
         and (p.status = 'active' or l.id is not null)) r), '[]'::jsonb),
    'server_now', now());
end $$;

-- Everything the evaluation screen needs (PLAN §8.6). Keys come back only to those who may correct them.
create function public.get_evaluation(p_test_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  t public.tests;
  v_edit boolean;
begin
  select * into t from public.tests where id = p_test_id;
  if not found or not private.can_read_test(t.id) then perform private.fail('NOT_FOUND'); end if;
  v_edit := t.owner_id = v_me or private.is_admin();
  return jsonb_build_object(
    'test', jsonb_build_object(
      'id', t.id, 'title', t.title, 'status', t.status, 'mode', t.mode, 'evaluation_mode', t.evaluation_mode,
      'opens_at', t.opens_at, 'closes_at', t.closes_at, 'latest_close', private.latest_close(t.id),
      'evaluated_at', t.evaluated_at, 'evaluation_runs', t.evaluation_runs, 'needs_reevaluation', t.needs_reevaluation,
      'evaluated_by_name', (select full_name from public.people where id = t.evaluated_by),
      'results_released_at', t.results_released_at, 'solutions_visible', t.solutions_visible,
      'answer_not_known_option', t.answer_not_known_option, 'blank_penalty', t.blank_penalty,
      'result_phase', private.result_phase(t), 'can_edit', v_edit),
    'blocker', private.evaluation_blocker(t),
    'counts', (
      select jsonb_build_object(
        'assigned', count(*),
        'not_started', count(*) filter (where l.status is null),
        'in_progress', count(*) filter (where l.status = 'in_progress'),
        'submitted', count(*) filter (where l.status = 'submitted'),
        'auto_submitted', count(*) filter (where l.status = 'auto_submitted'))
        from public.people p
        left join lateral (select a.status from public.attempts a where a.test_id = t.id and a.person_id = p.id
                            order by a.attempt_no desc limit 1) l on true
       where p.role = 'student' and private.is_assigned(t.id, p.id) and (p.status = 'active' or l.status is not null)),
    'summary', (
      select case when count(*) = 0 then null else jsonb_build_object(
               'graded', count(*), 'average', round(avg(f.score), 2),
               'median', round((percentile_cont(0.5) within group (order by f.score))::numeric, 2),
               'highest', max(f.score), 'lowest', min(f.score), 'max_score', max(f.max_score)) end
        from private.first_attempts(t.id) f),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', q.id, 'number', q.number, 'section', q.section, 'type', q.type, 'stem', left(q.stem, 300),
               'status', q.status, 'marks', q.marks, 'negative_marks', q.negative_marks, 'options', q.options,
               'key', case when v_edit then private.item_key(q.id) end,
               'stats', jsonb_build_object('n', st.n, 'correct', st.correct, 'skipped', st.skipped,
                                           'pct_correct', st.pct_correct, 'discrimination', st.discrimination),
               'flagged', coalesce(st.flagged, false))
             order by q.number)
        from (
          select i.id, row_number() over (order by s.position, i.position)::int as number, s.title as section,
                 qq.type, v.stem, i.status, i.marks, i.negative_marks,
                 (select coalesce(jsonb_agg(jsonb_build_object('id', o ->> 'id', 'text', o ->> 'text') order by ord), '[]'::jsonb)
                    from jsonb_array_elements(v.options) with ordinality x(o, ord)) as options
            from public.test_items i
            join public.test_sections s on s.id = i.section_id
            join public.questions qq on qq.id = i.question_id
            join public.question_versions v on v.id = i.question_version_id
           where i.test_id = t.id) q
        left join private.item_stats(t.id) st on st.item_id = q.id), '[]'::jsonb),
    'server_now', now());
end $$;

-- The staff dashboard (PLAN §8.1a): the action queue first, then live, upcoming and recently released tests.
-- A teacher sees the tests they own or teach; admins see all and the pending-approval count.
create function public.staff_dashboard() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  v_admin boolean := private.is_admin();
begin
  return jsonb_build_object(
    'actions', coalesce((
      select jsonb_agg(x order by x.sort_at) from (
        select t.id as test_id, t.title, private.result_phase(t) as phase,
               case when t.needs_reevaluation then 'reevaluate'
                    when t.evaluated_at is null then 'evaluate' else 'release' end as kind,
               t.owner_id = v_me or v_admin as can_edit,
               (select count(*) from public.attempts a where a.test_id = t.id and a.status <> 'in_progress')::int as submitted,
               coalesce(t.evaluated_at, private.latest_close(t.id)) as sort_at
          from public.tests t
         where t.status = 'published' and t.evaluation_mode = 'teacher' and private.can_read_test(t.id)
           and private.result_phase(t) in ('awaiting', 'evaluated')
           and exists (select 1 from public.attempts a where a.test_id = t.id)) x), '[]'::jsonb),
    'pending_people', case when v_admin then (select count(*) from public.people where status = 'pending') end,
    'live', coalesce((
      select jsonb_agg(x order by x.closes_at) from (
        select t.id as test_id, t.title, t.closes_at,
               (select count(*) from public.attempts a where a.test_id = t.id and a.status = 'in_progress')::int as in_progress,
               (select count(*) from public.attempts a where a.test_id = t.id and a.status <> 'in_progress')::int as submitted
          from public.tests t
         where t.status = 'published' and t.opens_at <= now() and (t.closes_at is null or t.closes_at > now())
           and t.mode = 'exam' and private.can_read_test(t.id)) x), '[]'::jsonb),
    'upcoming', coalesce((
      select jsonb_agg(x order by x.opens_at) from (
        select t.id as test_id, t.title, t.opens_at, t.closes_at
          from public.tests t
         where t.status = 'published' and t.opens_at > now() and private.can_read_test(t.id)
         order by t.opens_at limit 10) x), '[]'::jsonb),
    'released', coalesce((
      select jsonb_agg(x order by x.results_released_at desc) from (
        select t.id as test_id, t.title, t.results_released_at
          from public.tests t
         where t.status = 'published' and t.results_released_at > now() - interval '14 days' and private.can_read_test(t.id)
         order by t.results_released_at desc limit 5) x), '[]'::jsonb),
    'server_now', now());
end $$;

-- The Results hub (PLAN §8.1a). p_filters: { phase: open|awaiting|evaluated|released, category_id, batch_id, q }.
create function public.list_results(p_filters jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  f jsonb := coalesce(p_filters, '{}'::jsonb);
  v_q text := nullif(btrim(left(f ->> 'q', 200)), '');
begin
  return jsonb_build_object('rows', coalesce((
    select jsonb_agg(r order by r.sort_at desc nulls last) from (
      select t.id, t.title, t.mode, t.evaluation_mode, c.name::text as category, t.opens_at, t.closes_at,
             private.result_phase(t) as phase, t.needs_reevaluation, t.evaluated_at, t.results_released_at,
             (select coalesce(jsonb_agg(b.name order by b.name), '[]'::jsonb)
                from public.test_assignments a join public.batches b on b.id = a.batch_id where a.test_id = t.id) as batches,
             (select count(distinct a.person_id) from public.attempts a
               where a.test_id = t.id and a.status <> 'in_progress')::int as submitted,
             (select round(avg(fa.score), 2) from private.first_attempts(t.id) fa) as average,
             (select max(fa.max_score) from private.first_attempts(t.id) fa) as max_score,
             coalesce(t.closes_at, t.opens_at) as sort_at
        from public.tests t
        left join public.exam_categories c on c.id = t.category_id
       where t.status = 'published' and private.can_read_test(t.id)
         and (f ->> 'category_id' is null or t.category_id::text = f ->> 'category_id')
         and (f ->> 'batch_id' is null or exists (select 1 from public.test_assignments a
                                                   where a.test_id = t.id and a.batch_id::text = f ->> 'batch_id'))
         and (v_q is null or t.title ilike '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%')
       limit 500) r
     where f ->> 'phase' is null or r.phase = f ->> 'phase'), '[]'::jsonb),
    'server_now', now());
end $$;

-- ---------------------------------------------------------------- students

-- Phase 4's state, plus the last attempt's score once the student may see it (PLAN §8.8).
create or replace function private.student_test_state(p_test public.tests, p_me uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  w record;
  v_used int;
  v_live public.attempts;
  v_last public.attempts;
  v_cutoff timestamptz;
  v_state text;
begin
  select * into w from private.effective_window(p_test.id, p_me);
  select count(*) into v_used from public.attempts where test_id = p_test.id and person_id = p_me;
  select * into v_live from public.attempts
   where test_id = p_test.id and person_id = p_me and status = 'in_progress'
     and (deadline_at is null or deadline_at + private.save_grace() >= now());
  select * into v_last from public.attempts
   where test_id = p_test.id and person_id = p_me and status <> 'in_progress'
   order by attempt_no desc limit 1;
  v_cutoff := case when p_test.late_entry_minutes is null or w.opens_at is null then null
                   else w.opens_at + make_interval(mins => p_test.late_entry_minutes) end;

  v_state := case
    when v_live.id is not null then 'in_progress'
    when w.opens_at is not null and now() < w.opens_at then 'upcoming'
    when (w.closes_at is null or now() < w.closes_at) and (v_cutoff is null or now() <= v_cutoff)
         and (w.max_attempts is null or v_used < w.max_attempts) then 'open'
    when v_used > 0 then 'submitted'
    else 'missed' end;

  return jsonb_build_object(
    'state', v_state,
    'opens_at', w.opens_at, 'closes_at', w.closes_at, 'late_entry_until', v_cutoff,
    'extra_minutes', w.extra_minutes,
    'attempts_used', v_used, 'attempts_allowed', w.max_attempts,
    'live_attempt_id', v_live.id, 'live_deadline_at', v_live.deadline_at,
    'live_answered', case when v_live.id is null then null else
      (select count(*) from public.attempt_answers aa where aa.attempt_id = v_live.id
        and (aa.not_known or coalesce(cardinality(aa.selected_option_ids), 0) > 0 or aa.numeric_value is not null)) end,
    'last_attempt_id', v_last.id, 'last_submitted_at', v_last.submitted_at, 'last_status', v_last.status)
    || case when v_last.id is not null and private.scores_visible(v_last, p_test)
         then jsonb_build_object('last_result', jsonb_build_object('score', v_last.score, 'max_score', v_last.max_score))
         else '{}'::jsonb end;
end $$;

-- Submit (ATT-10, EVL-13): as in Phase 4, plus instant grading. The response is the same whatever the answers
-- were, so it can never act as an answer oracle (SEC-16); the score is read from student_get_result.
create or replace function public.student_submit(p_attempt_id uuid, p_nonce uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a public.attempts;
begin
  select * into a from private.my_attempt(p_attempt_id);
  if a.status = 'in_progress' then
    perform private.require_session(a, p_nonce);
    update public.attempts set status = 'submitted', submitted_at = now() where id = a.id returning * into a;
    if (select evaluation_mode from public.tests where id = a.test_id) = 'instant' then
      perform private.evaluate_attempts(a.test_id, array[a.id]);
    end if;
  end if;
  return jsonb_build_object('attempt_id', a.id, 'status', a.status, 'submitted_at', a.submitted_at, 'server_now', now());
end $$;

-- One attempt's per-question review: the paper in the student's order with their answer, the key, the explanation
-- and the marks. Only called once solutions are visible.
create function private.attempt_review(a public.attempts) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'number', x.n, 'item_id', i.id, 'section_id', i.section_id, 'type', q.type, 'status', i.status,
           'stem', v.stem, 'stem_ta', v.stem_ta, 'media', to_jsonb(v.media),
           'explanation', v.explanation, 'explanation_ta', v.explanation_ta,
           'options', (select coalesce(jsonb_agg(jsonb_build_object('id', o ->> 'id', 'text', o ->> 'text', 'text_ta', o ->> 'text_ta')
                                                 order by coalesce(ord2.n, ord)), '[]'::jsonb)
                         from jsonb_array_elements(v.options) with ordinality y(o, ord)
                         left join lateral (select z.n from jsonb_array_elements_text(a.option_order -> i.id::text)
                                              with ordinality z(id, n) where z.id = o ->> 'id') ord2 on true),
           'answer', jsonb_build_object('selected', to_jsonb(aa.selected_option_ids), 'numeric', aa.numeric_value::text,
                                        'not_known', coalesce(aa.not_known, false)),
           'key', private.item_key(i.id) - 'reason' - 'overridden',
           'is_correct', aa.is_correct, 'marks_awarded', aa.marks_awarded, 'marks', i.marks,
           'negative_marks', i.negative_marks, 'time_ms', coalesce(aa.time_spent_ms, 0))
         order by x.n), '[]'::jsonb)
    from unnest(a.item_order) with ordinality x(item_id, n)
    join public.test_items i on i.id = x.item_id
    join public.questions q on q.id = i.question_id
    join public.question_versions v on v.id = i.question_version_id
    left join public.attempt_answers aa on aa.attempt_id = a.id and aa.test_item_id = i.id;
$$;

-- What a student sees after submitting (PLAN §8.8, REL-01..05). Before their score is visible: only that it is in.
-- After: score, accuracy, time, rank and percentile among first attempts, and sections. The per-question review with
-- keys and explanations only once solutions are visible.
create or replace function public.student_get_result(p_attempt_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  a public.attempts;
  t public.tests;
  v_base jsonb;
  v_rank int;
  v_n int;
  v_le int;
  v_first boolean;
  v_solutions text;
begin
  select * into a from private.my_attempt(p_attempt_id);
  select * into t from public.tests where id = a.test_id;
  v_base := jsonb_build_object(
    'attempt_id', a.id, 'test_id', t.id, 'test_title', t.title, 'status', a.status,
    'submitted_at', a.submitted_at, 'questions', cardinality(a.item_order),
    'answered', (select count(*) from public.attempt_answers aa where aa.attempt_id = a.id
                  and (aa.not_known or coalesce(cardinality(aa.selected_option_ids), 0) > 0 or aa.numeric_value is not null)),
    'mode', t.mode, 'server_now', now());
  if not private.scores_visible(a, t) then
    return v_base || jsonb_build_object('results', 'awaiting');
  end if;

  v_first := exists (select 1 from private.first_attempts(t.id) f where f.id = a.id);
  if v_first then
    select count(*) filter (where f.score > a.score) + 1, count(*), count(*) filter (where f.score <= a.score)
      into v_rank, v_n, v_le from private.first_attempts(t.id) f;
  end if;
  v_solutions := case when private.solutions_visible(a, t) then 'visible'
                      when not t.solutions_visible then 'off' else 'after_close' end;

  return v_base || jsonb_build_object(
    'results', 'visible',
    'score', a.score, 'max_score', a.max_score,
    'percentage', case when a.max_score > 0 then round(100 * a.score / a.max_score, 1) end,
    'n_correct', a.n_correct, 'n_wrong', a.n_wrong, 'n_unanswered', a.n_unanswered,
    'accuracy', case when a.n_correct + a.n_wrong > 0 then round(100.0 * a.n_correct / (a.n_correct + a.n_wrong), 1) end,
    'avg_time_ms', (select round(avg(aa.time_spent_ms)) from public.attempt_answers aa
                     where aa.attempt_id = a.id and aa.test_item_id = any (a.item_order)),
    'rank', v_rank, 'participants', v_n,
    'percentile', case when v_n > 0 then round(100.0 * v_le / v_n, 1) end,
    'sections', (
      select coalesce(jsonb_agg(to_jsonb(x) - 'position' order by x.position), '[]'::jsonb) from (
        select s.id, s.title, s.position,
               coalesce(sum(aa.marks_awarded) filter (where i.status <> 'dropped'), 0) as score,
               coalesce(sum(i.marks) filter (where i.status <> 'dropped'), 0) as max_score,
               count(*) filter (where aa.is_correct and i.status <> 'dropped') as correct,
               count(*) filter (where aa.is_correct = false and i.status <> 'dropped') as wrong,
               count(*) filter (where aa.is_correct is null and i.status <> 'dropped') as unanswered
          from public.test_sections s
          join public.test_items i on i.section_id = s.id and i.id = any (a.item_order)
          left join public.attempt_answers aa on aa.attempt_id = a.id and aa.test_item_id = i.id
         where s.test_id = t.id
         group by s.id, s.title, s.position) x),
    'answer_not_known_option', t.answer_not_known_option,
    'solutions', v_solutions,
    'solutions_at', case when v_solutions = 'after_close' then private.latest_close(t.id) end,
    'review', case when v_solutions = 'visible' then private.attempt_review(a) end);
end $$;

-- ---------------------------------------------------------------- grants
revoke all on function private.result_phase(public.tests), private.first_attempts(uuid), private.item_stats(uuid),
  private.item_key(uuid), private.mark_stale(uuid), private.attempt_review(public.attempts) from public, anon, authenticated;

revoke all on function public.start_evaluation(uuid), public.correct_item_key(uuid, jsonb, text),
  public.set_item_status(uuid, text, text), public.release_results(uuid), public.unrelease_results(uuid),
  public.reopen_attempt(uuid, int, text), public.test_live_status(uuid), public.get_evaluation(uuid),
  public.staff_dashboard(), public.list_results(jsonb) from public, anon;
grant execute on function public.start_evaluation(uuid), public.correct_item_key(uuid, jsonb, text),
  public.set_item_status(uuid, text, text), public.release_results(uuid), public.unrelease_results(uuid),
  public.reopen_attempt(uuid, int, text), public.test_live_status(uuid), public.get_evaluation(uuid),
  public.staff_dashboard(), public.list_results(jsonb) to authenticated;
