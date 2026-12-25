-- SECURITY-REVIEW A1 + N3: which images a student may see is derived from the text on the server.
-- While writing: images in the stem and options only (an explanation image can give the answer away).
-- After solutions are visible: those plus the explanation's. A name in `media` that no text references is never
-- served to a student (the client-supplied list cannot widen access). Staff access is unchanged.

-- Image names a markdown text refers to as ![...](media:<name>).
create function private.media_in(p_text text) returns setof text
language sql immutable set search_path = '' as $$
  select m[1] from regexp_matches(coalesce(p_text, ''), '!\[[^\]]*\]\(media:([^)\s]+)\)', 'g') m;
$$;

-- The version's images (in `media` order) that the given texts reference.
create function private.media_of(v public.question_versions, p_explanation boolean) returns text[]
language sql immutable set search_path = '' as $$
  select coalesce(array_agg(u.m order by u.n), '{}')
    from unnest(v.media) with ordinality u(m, n)
   where u.m in (
     select private.media_in(x) from unnest(array[v.stem, v.stem_ta]
       || array(select t from jsonb_array_elements(coalesce(v.options, '[]'::jsonb)) o,
                     unnest(array[o ->> 'text', o ->> 'text_ta']) t)
       || case when p_explanation then array[v.explanation, v.explanation_ta] else '{}'::text[] end) x);
$$;

create function private.paper_media(v public.question_versions) returns text[]
language sql immutable set search_path = '' as $$ select private.media_of(v, false); $$;

create function private.review_media(v public.question_versions) returns text[]
language sql immutable set search_path = '' as $$ select private.media_of(v, true); $$;

-- A student may open an image of an item in their own attempt: paper images while writing, review images once
-- that attempt's solutions are visible.
create or replace function private.can_view_media(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_staff() or exists (
    select 1
      from public.attempts a
      join public.tests t on t.id = a.test_id
      join public.test_items i on i.test_id = a.test_id and i.id = any (a.item_order)
      join public.question_versions v on v.id = i.question_version_id
     where a.person_id = (select private.me())
       and ((a.status = 'in_progress' and p_name = any (private.paper_media(v)))
            or (private.solutions_visible(a, t) and p_name = any (private.review_media(v)))));
$$;

-- Same as Phase 4, with the paper's images only.
create or replace function public.student_get_paper(p_attempt_id uuid, p_nonce uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  a public.attempts;
  t public.tests;
begin
  select * into a from private.my_attempt(p_attempt_id);
  perform private.require_session(a, p_nonce);
  select * into t from public.tests where id = a.test_id;
  if a.status <> 'in_progress' then
    return jsonb_build_object('attempt', jsonb_build_object('id', a.id, 'status', a.status), 'server_now', now());
  end if;

  return jsonb_build_object(
    'test', jsonb_build_object('id', t.id, 'title', t.title, 'mode', t.mode,
              'answer_not_known_option', t.answer_not_known_option, 'blank_penalty', t.blank_penalty),
    'attempt', jsonb_build_object('id', a.id, 'status', a.status, 'started_at', a.started_at, 'deadline_at', a.deadline_at),
    'sections', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title, 'instructions', s.instructions)
                                           order by s.position)
                            from public.test_sections s
                           where s.test_id = t.id and exists (select 1 from public.test_items i where i.section_id = s.id and i.id = any (a.item_order))),
                         '[]'::jsonb),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', i.id, 'section_id', i.section_id, 'type', q.type, 'stem', v.stem, 'stem_ta', v.stem_ta,
               'options', coalesce((
                  select jsonb_agg(jsonb_build_object('id', o ->> 'id', 'text', o ->> 'text', 'text_ta', o ->> 'text_ta') order by k.ord)
                    from jsonb_array_elements_text(a.option_order -> i.id::text) with ordinality k(oid, ord)
                    join jsonb_array_elements(v.options) o on o ->> 'id' = k.oid), '[]'::jsonb),
               'media', to_jsonb(private.paper_media(v)),
               'marks', coalesce(i.marks, t.default_marks), 'negative_marks', coalesce(i.negative_marks, t.default_negative))
             order by n.ord)
        from unnest(a.item_order) with ordinality n(item_id, ord)
        join public.test_items i on i.id = n.item_id
        join public.questions q on q.id = i.question_id
        join public.question_versions v on v.id = i.question_version_id), '[]'::jsonb),
    'saved', coalesce((
      select jsonb_agg(jsonb_build_object('item_id', aa.test_item_id, 'selected', to_jsonb(aa.selected_option_ids),
               'numeric', aa.numeric_value::text, 'not_known', aa.not_known, 'marked', aa.marked_for_review))
        from public.attempt_answers aa where aa.attempt_id = a.id), '[]'::jsonb),
    'server_now', now());
end $$;

-- Same as Phase 5, with the review's images only.
create or replace function private.attempt_review(a public.attempts) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'number', x.n, 'item_id', i.id, 'section_id', i.section_id, 'type', q.type, 'status', i.status,
           'stem', v.stem, 'stem_ta', v.stem_ta, 'media', to_jsonb(private.review_media(v)),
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

revoke all on function private.media_in(text), private.media_of(public.question_versions, boolean),
  private.paper_media(public.question_versions), private.review_media(public.question_versions)
  from public, anon, authenticated;
