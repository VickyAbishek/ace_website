-- SECURITY-REVIEW P1-P3.
-- P1 report_person: only published exams can be "missed" (one archived before it ran was cancelled).
-- P2 report_batch: former (inactive) students count only if they wrote one of this batch's tests.
-- P3 report_person: no email in the payload (no screen shows it; data minimisation).

create or replace function public.report_person(p_person_id uuid) returns jsonb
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
      'id', p.id, 'full_name', p.full_name, 'roll_no', p.roll_no, 'status', p.status,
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
                or (t.status = 'published' and t.mode = 'exam' and private.is_assigned(t.id, p.id)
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

create or replace function public.report_batch(p_batch_id uuid) returns jsonb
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
     and (p.status = 'active' or exists (
            select 1 from public.attempts a join public.test_assignments ta on ta.test_id = a.test_id
             where a.person_id = p.id and ta.batch_id = b.id));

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
