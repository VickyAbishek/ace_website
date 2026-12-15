-- Phase 6: reports (PLAN §7 report_*, §8.7; TEST-PLAN RPT-01..08, SEC-17).
--
-- Every report reads first attempts only (private.first_attempts), the same set ranks use, so a report, the
-- evaluation screen and a student's rank never disagree. Before a test is evaluated a report says how many have
-- submitted and nothing more: no scores, no item statistics (RPT-08). Staff only; a teacher sees the tests they own
-- or teach and the students and batches they share (RPT-03). Unknown or unreadable ids are NOT_FOUND, as in Phase 5.

-- ---------------------------------------------------------------- helpers

-- Scores exist for staff to read: instant tests as soon as anything is graded, teacher tests once evaluated.
create function private.report_ready(t public.tests) returns boolean
language sql stable security definer set search_path = '' as $$
  select t.status <> 'draft' and (t.evaluation_mode = 'instant' or t.evaluated_at is not null)
     and exists (select 1 from public.attempts a where a.test_id = t.id and a.graded_at is not null);
$$;

-- The caller may read this test's reports, or NOT_FOUND.
create function private.report_test_row(p_test_id uuid) returns public.tests
language plpgsql stable security definer set search_path = '' as $$
declare t public.tests;
begin
  perform private.require_staff();
  select * into t from public.tests where id = p_test_id;
  if not found or t.status = 'draft' or not private.can_read_test(t.id) then perform private.fail('NOT_FOUND'); end if;
  return t;
end $$;

create function private.report_header(t public.tests) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', t.id, 'title', t.title, 'mode', t.mode, 'evaluation_mode', t.evaluation_mode,
    'category', (select c.name::text from public.exam_categories c where c.id = t.category_id),
    'opens_at', t.opens_at, 'closes_at', t.closes_at, 'evaluated_at', t.evaluated_at,
    'needs_reevaluation', t.needs_reevaluation, 'results_released_at', t.results_released_at,
    'result_phase', private.result_phase(t), 'can_edit', t.owner_id = private.me() or private.is_admin(),
    'questions', (select count(*) from public.test_items i where i.test_id = t.id)::int);
$$;

-- Assigned students by where their latest attempt stands (the only numbers a report shows before evaluation).
create function private.submission_counts(p_test_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'assigned', count(*),
    'not_started', count(*) filter (where l.status is null),
    'in_progress', count(*) filter (where l.status = 'in_progress'),
    'submitted', count(*) filter (where l.status in ('submitted', 'auto_submitted')))
    from public.people p
    left join lateral (select a.status from public.attempts a where a.test_id = p_test_id and a.person_id = p.id
                        order by a.attempt_no desc limit 1) l on true
   where p.role = 'student' and private.is_assigned(p_test_id, p.id) and (p.status = 'active' or l.status is not null);
$$;

-- The caller may see this person's report: admins anyone; teachers a student who shares a batch with them, or
-- who is assigned to or has attempted a test they can read.
create function private.can_read_person(p_person_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin()
      or (private.is_staff() and (
            private.shares_batch(p_person_id)
            or exists (select 1 from public.test_assignments a
                        where a.person_id = p_person_id and private.can_read_test(a.test_id))
            or exists (select 1 from public.attempts a
                        where a.person_id = p_person_id and private.can_read_test(a.test_id))));
$$;

-- One person's graded first attempts on tests whose reports are ready, answer by answer, with the syllabus.
-- The base of the topic tables in the student and batch reports.
create function private.topic_answers(p_person_ids uuid[], p_test_ids uuid[])
returns table (person_id uuid, subject_id uuid, subject text, topic_id uuid, topic text, is_correct boolean, answered boolean)
language sql stable security definer set search_path = '' as $$
  select f.person_id, q.subject_id, s.name::text, q.topic_id, tp.name::text, aa.is_correct,
         aa.is_correct is not null
    from unnest(p_test_ids) x(test_id)
    cross join lateral private.first_attempts(x.test_id) f
    join public.attempt_answers aa on aa.attempt_id = f.id and aa.test_item_id = any (f.item_order)
    join public.test_items i on i.id = aa.test_item_id and i.status = 'active'
    join public.questions q on q.id = i.question_id
    join public.subjects s on s.id = q.subject_id
    left join public.topics tp on tp.id = q.topic_id
   where f.person_id = any (p_person_ids);
$$;

-- ---------------------------------------------------------------- test report

-- PLAN §8.7 "Test": tiles, a 10-bucket histogram by percentage, section averages, the student table (rank, score,
-- time taken, focus losses, status) and who has not attempted.
create function public.report_test(p_test_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  t public.tests := private.report_test_row(p_test_id);
  v_base jsonb;
begin
  v_base := jsonb_build_object('test', private.report_header(t), 'counts', private.submission_counts(t.id),
                               'server_now', now());
  if not private.report_ready(t) then return v_base || jsonb_build_object('ready', false); end if;

  return v_base || (
    with f as (select * from private.first_attempts(t.id)),
    s as (
      select f.*, rank() over (order by f.score desc) as rnk,
             case when f.max_score > 0 then round(100 * f.score / f.max_score, 1) end as pct
        from f)
    select jsonb_build_object(
      'ready', true,
      'summary', (select jsonb_build_object(
                    'attempted', count(*), 'average', round(avg(score), 2),
                    'median', round((percentile_cont(0.5) within group (order by score))::numeric, 2),
                    'highest', max(score), 'lowest', min(score), 'max_score', max(max_score),
                    'average_pct', round(avg(pct), 1))
                    from s),
      'histogram', (select jsonb_agg(jsonb_build_object('from_pct', b * 10, 'to_pct', b * 10 + 10,
                                                        'count', (select count(*) from s
                                                                   where least(9, greatest(0, floor(coalesce(s.pct, 0) / 10)))::int = b))
                                     order by b)
                      from generate_series(0, 9) b),
      'sections', (
        select coalesce(jsonb_agg(jsonb_build_object('id', sec.id, 'title', sec.title, 'average', x.average,
                                                     'max_score', x.max_score) order by sec.position), '[]'::jsonb)
          from public.test_sections sec
          cross join lateral (
            select round(avg(y.score), 2) as average, max(y.max_score) as max_score from (
              select f.id,
                     coalesce(sum(aa.marks_awarded) filter (where i.status <> 'dropped'), 0) as score,
                     coalesce(sum(coalesce(i.marks, t.default_marks)) filter (where i.status <> 'dropped'), 0) as max_score
                from f
                join public.test_items i on i.section_id = sec.id and i.id = any (f.item_order)
                left join public.attempt_answers aa on aa.attempt_id = f.id and aa.test_item_id = i.id
               group by f.id) y) x
         where sec.test_id = t.id),
      'students', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'rank', s.rnk, 'person_id', p.id, 'full_name', p.full_name, 'roll_no', p.roll_no,
                 'attempt_id', s.id, 'attempt_no', s.attempt_no, 'status', s.status,
                 'score', s.score, 'max_score', s.max_score, 'percentage', s.pct,
                 'n_correct', s.n_correct, 'n_wrong', s.n_wrong, 'n_unanswered', s.n_unanswered,
                 'started_at', s.started_at, 'submitted_at', s.submitted_at,
                 'time_ms', (extract(epoch from s.submitted_at - s.started_at) * 1000)::bigint,
                 'focus_lost', (select count(*) from public.attempt_events e
                                 where e.attempt_id = s.id and e.kind = 'focus_lost')::int,
                 'attempts', (select count(*) from public.attempts a2
                               where a2.test_id = t.id and a2.person_id = p.id and a2.status <> 'in_progress')::int)
               order by s.rnk, p.full_name)
          from s join public.people p on p.id = s.person_id), '[]'::jsonb),
      'not_attempted', coalesce((
        select jsonb_agg(jsonb_build_object('person_id', p.id, 'full_name', p.full_name, 'roll_no', p.roll_no)
                         order by p.full_name)
          from public.people p
         where p.role = 'student' and p.status = 'active' and private.is_assigned(t.id, p.id)
           and not exists (select 1 from public.attempts a where a.test_id = t.id and a.person_id = p.id)), '[]'::jsonb)));
end $$;

-- ---------------------------------------------------------------- item analysis

-- PLAN §8.7 "Item analysis": per item % correct, % skipped, discrimination (private.item_stats), the option
-- distribution, "Answer not known" count and average time, over first attempts; "check key?" flags. Keys come back
-- only to those who may correct them (as on the evaluation screen).
create function public.report_items(p_test_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  t public.tests := private.report_test_row(p_test_id);
  v_edit boolean := t.owner_id = private.me() or private.is_admin();
  v_base jsonb;
begin
  v_base := jsonb_build_object('test', private.report_header(t), 'counts', private.submission_counts(t.id),
                               'server_now', now());
  if not private.report_ready(t) then return v_base || jsonb_build_object('ready', false, 'items', '[]'::jsonb); end if;

  return v_base || jsonb_build_object('ready', true, 'items', coalesce((
    with f as (select * from private.first_attempts(t.id)),
    ans as (
      select aa.* from f join public.attempt_answers aa on aa.attempt_id = f.id and aa.test_item_id = any (f.item_order)),
    per as materialized (
      select ans.test_item_id, count(*) filter (where ans.not_known)::int as not_known,
             count(*) filter (where ans.is_correct = false)::int as wrong,
             round(avg(ans.time_spent_ms))::int as avg_time_ms
        from ans group by ans.test_item_id),
    -- materialized: it is read once per option below, and an inlined CTE would re-aggregate every time.
    picks as materialized (
      select ans.test_item_id, o.id as option_id, count(*)::int as n
        from ans cross join lateral unnest(ans.selected_option_ids) o(id)
       group by ans.test_item_id, o.id),
    items as (
      select i.id, row_number() over (order by sec.position, i.position)::int as number, sec.title as section,
             q.type, v.stem, v.options, i.status, i.marks, i.negative_marks
        from public.test_items i
        join public.test_sections sec on sec.id = i.section_id
        join public.questions q on q.id = i.question_id
        join public.question_versions v on v.id = i.question_version_id
       where i.test_id = t.id)
    select jsonb_agg(jsonb_build_object(
             'id', it.id, 'number', it.number, 'section', it.section, 'type', it.type, 'stem', left(it.stem, 300),
             'status', it.status, 'marks', it.marks, 'negative_marks', it.negative_marks,
             'key', case when v_edit then private.item_key(it.id) - 'reason' end,
             'options', (select coalesce(jsonb_agg(jsonb_build_object(
                                  'id', o ->> 'id', 'text', left(o ->> 'text', 120),
                                  'count', coalesce((select pk.n from picks pk
                                                      where pk.test_item_id = it.id and pk.option_id = o ->> 'id'), 0))
                                order by ord), '[]'::jsonb)
                           from jsonb_array_elements(it.options) with ordinality y(o, ord)),
             'stats', jsonb_build_object(
               'n', coalesce(st.n, 0), 'correct', coalesce(st.correct, 0), 'wrong', coalesce(per.wrong, 0),
               'skipped', coalesce(st.skipped, 0), 'not_known', coalesce(per.not_known, 0),
               'pct_correct', st.pct_correct,
               'pct_skipped', case when st.n > 0 then round(100.0 * st.skipped / st.n, 1) end,
               'discrimination', st.discrimination, 'avg_time_ms', per.avg_time_ms),
             'flagged', coalesce(st.flagged, false))
           order by it.number)
      from items it
      left join private.item_stats(t.id) st on st.item_id = it.id
      left join per on per.test_item_id = it.id), '[]'::jsonb));
end $$;

-- ---------------------------------------------------------------- student report

-- PLAN §8.7 "Student": every readable test the student has attempted or missed, the score trend once a test's
-- report is ready, and accuracy by subject and topic. Anonymised people come back as "Removed user" (RPT-04).
create function public.report_person(p_person_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  p public.people;
  v_ready uuid[];
begin
  select * into p from public.people where id = p_person_id;
  if not found or p.role <> 'student' or not private.can_read_person(p.id) then perform private.fail('NOT_FOUND'); end if;

  select coalesce(array_agg(t.id), '{}') into v_ready
    from public.tests t
   where t.status <> 'draft' and private.can_read_test(t.id) and private.report_ready(t)
     and exists (select 1 from public.attempts a where a.test_id = t.id and a.person_id = p.id);

  return jsonb_build_object(
    'person', jsonb_build_object(
      'id', p.id, 'full_name', p.full_name, 'roll_no', p.roll_no, 'email', p.email, 'status', p.status,
      -- Only batches the caller may see: a teacher learns nothing about a student's other courses.
      'batches', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'name', b.name) order by b.name), '[]'::jsonb)
                    from public.batch_members bm join public.batches b on b.id = bm.batch_id
                   where bm.person_id = p.id
                     and (private.is_admin() or bm.batch_id in (select private.my_batch_ids())))),
    'tests', coalesce((
      select jsonb_agg(r order by r.sort_at desc nulls last) from (
        select t.id as test_id, t.title, t.mode, private.result_phase(t) as phase, t.opens_at, t.closes_at,
               coalesce(fa.submitted_at, t.closes_at, t.opens_at) as sort_at,
               (select count(*) from public.attempts a where a.test_id = t.id and a.person_id = p.id)::int as attempts,
               (select a.status from public.attempts a where a.test_id = t.id and a.person_id = p.id
                 order by a.attempt_no desc limit 1) as last_status,
               case when t.id = any (v_ready) and fa.id is not null then 'graded'
                    when exists (select 1 from public.attempts a where a.test_id = t.id and a.person_id = p.id) then 'pending'
                    else 'missed' end as state,
               case when t.id = any (v_ready) then fa.score end as score,
               case when t.id = any (v_ready) then fa.max_score end as max_score,
               case when t.id = any (v_ready) and fa.max_score > 0 then round(100 * fa.score / fa.max_score, 1) end as percentage,
               case when t.id = any (v_ready) and fa.id is not null then rk.rank end as rank,
               case when t.id = any (v_ready) then rk.participants end as participants,
               case when t.id = any (v_ready) then fa.id end as attempt_id
          from public.tests t
          left join lateral (select * from private.first_attempts(t.id) f where f.person_id = p.id) fa on true
          left join lateral (
            select (count(*) filter (where f.score > fa.score) + 1)::int as rank, count(*)::int as participants
              from private.first_attempts(t.id) f) rk on true
         where t.status <> 'draft' and private.can_read_test(t.id)
           and (exists (select 1 from public.attempts a where a.test_id = t.id and a.person_id = p.id)
                or (t.mode = 'exam' and private.is_assigned(t.id, p.id)
                    and (select w.closes_at from private.effective_window(t.id, p.id) w) < now()))) r),
      '[]'::jsonb),
    'topics', coalesce((
      select jsonb_agg(jsonb_build_object(
               'subject', x.subject, 'topic', x.topic, 'questions', x.questions, 'correct', x.correct,
               'wrong', x.answered - x.correct, 'skipped', x.questions - x.answered,
               'accuracy', case when x.answered > 0 then round(100.0 * x.correct / x.answered, 1) end,
               'pct_correct', round(100.0 * x.correct / x.questions, 1))
             order by x.subject, x.topic nulls first)
        from (select ta.subject, ta.topic, count(*)::int as questions,
                     count(*) filter (where ta.is_correct)::int as correct,
                     count(*) filter (where ta.answered)::int as answered
                from private.topic_answers(array[p.id], v_ready) ta
               group by ta.subject, ta.topic) x), '[]'::jsonb),
    'server_now', now());
end $$;

-- ---------------------------------------------------------------- batch report

-- PLAN §8.7 "Batch": per test, the batch's average beside everyone's; and a heatmap of students × topics
-- (accuracy over answered questions) across the batch's evaluated tests.
create function public.report_batch(p_batch_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  b public.batches;
  v_members uuid[];
  v_ready uuid[];
begin
  select * into b from public.batches where id = p_batch_id;
  if not found or not (private.is_admin() or b.id in (select private.my_batch_ids())) then
    perform private.fail('NOT_FOUND');
  end if;

  select coalesce(array_agg(p.id), '{}') into v_members
    from public.batch_members bm join public.people p on p.id = bm.person_id
   where bm.batch_id = b.id and p.role = 'student'
     and (p.status = 'active' or exists (select 1 from public.attempts a where a.person_id = p.id));

  select coalesce(array_agg(t.id), '{}') into v_ready
    from public.tests t
   where t.status <> 'draft' and private.can_read_test(t.id) and private.report_ready(t)
     and exists (select 1 from public.test_assignments a where a.test_id = t.id and a.batch_id = b.id);

  return jsonb_build_object(
    'batch', jsonb_build_object(
      'id', b.id, 'name', b.name, 'starts_on', b.starts_on, 'ends_on', b.ends_on, 'archived_at', b.archived_at,
      'category', (select c.name::text from public.exam_categories c where c.id = b.category_id),
      'students', cardinality(v_members)),
    'tests', coalesce((
      select jsonb_agg(r order by r.opens_at desc nulls last) from (
        select t.id as test_id, t.title, t.mode, t.opens_at, t.closes_at, private.result_phase(t) as phase,
               t.id = any (v_ready) as ready,
               (select count(distinct a.person_id) from public.attempts a
                 where a.test_id = t.id and a.person_id = any (v_members) and a.status <> 'in_progress')::int as submitted,
               case when t.id = any (v_ready) then x.batch_average end as batch_average,
               case when t.id = any (v_ready) then x.batch_pct end as batch_pct,
               case when t.id = any (v_ready) then x.all_average end as all_average,
               case when t.id = any (v_ready) then x.all_pct end as all_pct,
               case when t.id = any (v_ready) then x.max_score end as max_score
          from public.tests t
          cross join lateral (
            select round(avg(f.score) filter (where f.person_id = any (v_members)), 2) as batch_average,
                   round(avg(100 * f.score / nullif(f.max_score, 0)) filter (where f.person_id = any (v_members)), 1) as batch_pct,
                   round(avg(f.score), 2) as all_average,
                   round(avg(100 * f.score / nullif(f.max_score, 0)), 1) as all_pct,
                   max(f.max_score) as max_score
              from private.first_attempts(t.id) f) x
         where t.status <> 'draft' and private.can_read_test(t.id)
           and exists (select 1 from public.test_assignments a where a.test_id = t.id and a.batch_id = b.id)) r),
      '[]'::jsonb),
    'heatmap', (
      with ta as (select * from private.topic_answers(v_members, v_ready)),
      topics as (
        select ta.subject_id, ta.topic_id, min(ta.subject) as subject, min(ta.topic) as topic,
               count(*) filter (where ta.answered)::int as answered, count(*) filter (where ta.is_correct)::int as correct
          from ta group by ta.subject_id, ta.topic_id),
      cells as (
        select ta.person_id, ta.subject_id, ta.topic_id,
               count(*) filter (where ta.answered)::int as answered, count(*) filter (where ta.is_correct)::int as correct,
               count(*)::int as questions
          from ta group by ta.person_id, ta.subject_id, ta.topic_id)
      select jsonb_build_object(
        'topics', coalesce((
          select jsonb_agg(jsonb_build_object(
                   'key', tp.subject_id::text || ':' || coalesce(tp.topic_id::text, ''), 'subject', tp.subject,
                   'topic', tp.topic,
                   'accuracy', case when tp.answered > 0 then round(100.0 * tp.correct / tp.answered, 1) end)
                 order by tp.subject, tp.topic nulls first)
            from topics tp), '[]'::jsonb),
        'rows', coalesce((
          select jsonb_agg(jsonb_build_object(
                   'person_id', p.id, 'full_name', p.full_name, 'roll_no', p.roll_no,
                   'cells', coalesce((
                     select jsonb_object_agg(c.subject_id::text || ':' || coalesce(c.topic_id::text, ''),
                              jsonb_build_object('answered', c.answered, 'correct', c.correct, 'questions', c.questions,
                                                 'accuracy', case when c.answered > 0
                                                                  then round(100.0 * c.correct / c.answered, 1) end))
                       from cells c where c.person_id = p.id), '{}'::jsonb))
                 order by p.full_name)
            from public.people p where p.id = any (v_members)), '[]'::jsonb))),
    'server_now', now());
end $$;

-- ---------------------------------------------------------------- student lookup (Results hub, PLAN §8.1a)

-- Students the caller may see a report for, by name, roll number or email. At most 20.
create function public.find_students(p_q text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  v_q text := nullif(btrim(left(p_q, 100)), '');
  v_like text;
begin
  if v_q is null or length(v_q) < 2 then
    return jsonb_build_object('rows', '[]'::jsonb, 'server_now', now());
  end if;
  v_like := '%' || replace(replace(replace(lower(v_q), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  return jsonb_build_object('rows', coalesce((
    select jsonb_agg(r order by r.full_name) from (
      select p.id, p.full_name, p.roll_no, p.status,
             (select coalesce(jsonb_agg(b.name order by b.name), '[]'::jsonb)
                from public.batch_members bm join public.batches b on b.id = bm.batch_id
               where bm.person_id = p.id
                 and (private.is_admin() or bm.batch_id in (select private.my_batch_ids()))) as batches
        from public.people p
       where p.role = 'student'
         and (lower(p.full_name) like v_like or lower(coalesce(p.roll_no, '')) like v_like or lower(p.email::text) like v_like)
         and private.can_read_person(p.id)
       order by p.full_name
       limit 20) r), '[]'::jsonb),
    'server_now', now());
end $$;

-- ---------------------------------------------------------------- smart pick: "already seen" from real attempts
-- Carried from Phase 3: a question counts as seen when it was in an attempt (any test) by one of this test's
-- assignees, not merely in a test assigned to their batch.
create or replace function public.pick_questions(p_request jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  r jsonb := coalesce(p_request, '{}'::jsonb);
  f jsonb := coalesce(p_request -> 'filters', '{}'::jsonb);
  v_count int := private.int_in(r -> 'count', 1, 200, 'INVALID_COUNT');
  v_days int := private.int_in(r -> 'avoid_used_days', 1, 3650, 'INVALID_DAYS');
  v_avoid_seen boolean;
  v_test uuid;
  v_exclude uuid[];
  v_difficulties int[];
  v_result jsonb;
begin
  if v_count is null then perform private.fail('INVALID_COUNT'); end if;
  begin
    v_test := nullif(r ->> 'test_id', '')::uuid;
    v_avoid_seen := coalesce((r ->> 'avoid_seen')::boolean, false);
    v_exclude := array(select x::uuid from jsonb_array_elements_text(coalesce(r -> 'exclude_question_ids', '[]'::jsonb)) x);
    v_difficulties := array(select x::int from jsonb_array_elements_text(coalesce(f -> 'difficulties', '[]'::jsonb)) x);
  exception when invalid_text_representation or invalid_parameter_value then perform private.fail('INVALID_INPUT');
  end;
  if v_test is not null and not private.can_read_test(v_test) then perform private.fail('NOT_FOUND'); end if;

  with students as (
    select bm.person_id from public.test_assignments a join public.batch_members bm on bm.batch_id = a.batch_id
     where a.test_id = v_test
    union
    select a.person_id from public.test_assignments a where a.test_id = v_test and a.person_id is not null
  ), seen as (
    select distinct ti.question_id
      from public.attempts att
      join public.test_items ti on ti.id = any (att.item_order)
     where v_avoid_seen and att.test_id is distinct from v_test
       and att.person_id in (select person_id from students)
  ), cand as (
    select q.id, u.last_used_at,
           coalesce(v_days is not null and u.last_used_at >= now() - make_interval(days => v_days), false)
            or q.id in (select question_id from seen) as stale   -- never used: last_used_at is null, so not stale
      from public.questions q
     cross join lateral private.question_usage(q.id, v_test) u
     where q.archived_at is null
       and not (q.id = any (v_exclude))
       and (f ->> 'subject_id' is null or q.subject_id::text = f ->> 'subject_id')
       and (f ->> 'topic_id' is null or q.topic_id::text = f ->> 'topic_id')
       and (f ->> 'type' is null or q.type::text = f ->> 'type')
       and (cardinality(v_difficulties) = 0 or q.difficulty = any (v_difficulties))
       and (f ->> 'category_id' is null or exists (
             select 1 from public.question_categories qc where qc.question_id = q.id and qc.category_id::text = f ->> 'category_id'))
  ), picked as (
    select c.id, c.stale, row_number() over (order by c.stale, case when c.stale then c.last_used_at end asc nulls first, random()) as n
      from cand c
     order by n limit v_count
  )
  select jsonb_build_object(
           'requested', v_count,
           'matching', (select count(*) from cand)::int,
           'fresh', (select count(*) from cand where not stale)::int,
           'repeats', (select count(*) from picked where stale)::int,
           'questions', coalesce((select jsonb_agg(private.question_brief(p.id, null, v_test) order by p.n) from picked p), '[]'::jsonb),
           'server_now', now())
    into v_result;
  return v_result;
end $$;

-- Speeds up the per-person lookups above (first attempts, "seen", report_person).
create index if not exists attempts_person_test_idx on public.attempts (person_id, test_id);

-- ---------------------------------------------------------------- grants
revoke all on function private.report_ready(public.tests), private.report_test_row(uuid), private.report_header(public.tests),
  private.submission_counts(uuid), private.can_read_person(uuid), private.topic_answers(uuid[], uuid[])
  from public, anon, authenticated;

revoke all on function public.report_test(uuid), public.report_items(uuid), public.report_person(uuid),
  public.report_batch(uuid), public.find_students(text) from public, anon;
grant execute on function public.report_test(uuid), public.report_items(uuid), public.report_person(uuid),
  public.report_batch(uuid), public.find_students(text) to authenticated;
