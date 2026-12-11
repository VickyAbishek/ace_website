-- Phase 3: smart pick for the builder (TST-08, TST-11) and real "times used / last used" in the bank list.

-- Pick N questions for a section (PLAN §8.5 "Smart pick").
-- p_request: { filters: { subject_id, topic_id, type, category_id, difficulties: [1..5] }, count 1-200,
--              exclude_question_ids: [..] (already in the test), test_id (the draft being built),
--              avoid_used_days: N (skip questions scheduled in any test in the last N days),
--              avoid_seen: bool (skip questions already given to this test's assignees) }
-- Fresh questions are picked at random. When too few remain, the rest are filled with "repeats", least
-- recently used first, and the counts say so. Returns no keys.
create function public.pick_questions(p_request jsonb) returns jsonb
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
      from public.test_items ti join public.tests t on t.id = ti.test_id
     where v_avoid_seen and t.status <> 'draft' and t.id is distinct from v_test
       and exists (select 1 from public.test_assignments a
                    where a.test_id = t.id
                      and (a.person_id in (select person_id from students)
                           or a.batch_id in (select bm.batch_id from public.batch_members bm
                                              where bm.person_id in (select person_id from students))))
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

grant execute on function public.pick_questions(jsonb) to authenticated;

-- The bank list now reports how often each question was used in published tests, and when.
create or replace function public.search_questions(p_filters jsonb default '{}'::jsonb, p_page int default 1) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  f jsonb := coalesce(p_filters, '{}'::jsonb);
  v_q text := nullif(btrim(left(f ->> 'q', 200)), '');
  v_like text;
  v_page int := greatest(1, least(coalesce(p_page, 1), 10000));
  v_owner uuid;
  v_total int;
  v_rows jsonb;
begin
  begin
    v_owner := case when f ->> 'owner' = 'me' then v_me else nullif(f ->> 'owner', '')::uuid end;
  exception when invalid_text_representation then v_owner := null;
  end;

  -- Search text is literal: escape LIKE wildcards so "50%" finds "50%".
  v_like := '%' || replace(replace(replace(coalesce(v_q, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';

  with matched as (
    select q.*, v.stem, v.stem_ta, v.version_no, v.options, v.explanation, v.explanation_ta
      from public.questions q
      join public.question_versions v on v.id = q.current_version_id
     where (q.archived_at is not null) = (coalesce(f ->> 'archived', '') = 'true')
       and (v_q is null or v.stem ilike v_like or v.stem_ta ilike v_like
            or ('Q-' || q.number::text) = upper(v_q) or q.number::text = v_q)
       and (f ->> 'subject_id' is null or q.subject_id::text = f ->> 'subject_id')
       and (f ->> 'topic_id' is null or q.topic_id::text = f ->> 'topic_id')
       and (f ->> 'type' is null or q.type::text = f ->> 'type')
       and (f ->> 'difficulty' is null or q.difficulty::text = f ->> 'difficulty')
       and (f ->> 'tag' is null or (f ->> 'tag') = any (q.tags))
       and (v_owner is null or q.owner_id = v_owner)
       and (f ->> 'category_id' is null or exists (
             select 1 from public.question_categories qc where qc.question_id = q.id and qc.category_id::text = f ->> 'category_id'))
  ), counted as (select count(*)::int n from matched)
  select (select n from counted),
         coalesce(jsonb_agg(row_to_json(r) order by r.number desc), '[]'::jsonb)
    into v_total, v_rows
    from (
      select m.id, m.number, m.type, m.difficulty, m.tags, m.version_no, m.archived_at is not null as archived,
             left(m.stem, 240) as stem, left(m.stem_ta, 240) as stem_ta,
             s.name::text as subject, t.name::text as topic, p.full_name as owner_name,
             m.owner_id = v_me as mine, (m.owner_id = v_me or private.is_admin()) as can_edit,
             case
               when m.stem_ta is null and not exists (select 1 from jsonb_array_elements(m.options) o where o ->> 'text_ta' is not null)
                    and m.explanation_ta is null then 'none'
               when m.stem_ta is not null
                    and not exists (select 1 from jsonb_array_elements(m.options) o where o ->> 'text_ta' is null)
                    and (m.explanation is null or m.explanation_ta is not null) then 'full'
               else 'partial'
             end as tamil,
             u.times_used, u.last_used_at
        from matched m
        join public.subjects s on s.id = m.subject_id
        left join public.topics t on t.id = m.topic_id
        join public.people p on p.id = m.owner_id
        cross join lateral private.question_usage(m.id) u
       order by m.number desc
       offset (v_page - 1) * 50 limit 50
    ) r;

  return jsonb_build_object('total', coalesce(v_total, 0), 'page', v_page, 'page_size', 50, 'rows', v_rows, 'server_now', now());
end $$;

