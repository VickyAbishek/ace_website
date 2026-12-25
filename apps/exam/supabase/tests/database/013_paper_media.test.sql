-- SECURITY-REVIEW A1 + N3: during a live attempt a student gets, and may sign, only the images in the question
-- and its options, never the explanation's; an image name not referenced in the text is never served to students.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

-- Image names: s = stem, o = option, x = explanation, u = listed in media but referenced nowhere.
create function tests.m(p text) returns text language sql immutable as $$
  select '00000000-0000-4000-9000-0000000000' || p || '.png';
$$;
create function tests.v(p jsonb) returns public.question_versions language sql immutable as $$
  select jsonb_populate_record(null::public.question_versions, p);
$$;
grant execute on function tests.m(text) to authenticated;

-- ---------------------------------------------------------------- the media lists
select is(private.paper_media(tests.v(jsonb_build_object(
            'stem', format('Look ![](media:%s)', tests.m('s1')),
            'options', jsonb_build_array(jsonb_build_object('id', 'a', 'text', format('![](media:%s)', tests.m('o1')))),
            'explanation', format('Because ![](media:%s)', tests.m('x1')),
            'media', array[tests.m('s1'), tests.m('o1'), tests.m('x1'), tests.m('u1')]))),
          array[tests.m('s1'), tests.m('o1')],
          'the paper lists stem and option images only');
select is(private.review_media(tests.v(jsonb_build_object(
            'stem', format('Look ![](media:%s)', tests.m('s1')),
            'explanation_ta', format('![](media:%s)', tests.m('x1')),
            'media', array[tests.m('s1'), tests.m('x1'), tests.m('u1')]))),
          array[tests.m('s1'), tests.m('x1')],
          'the review adds explanation images (Tamil too), still nothing unreferenced');
select is(private.paper_media(tests.v(jsonb_build_object(
            'stem', 'x', 'stem_ta', format('![](media:%s)', tests.m('s2')),
            'options', jsonb_build_array(jsonb_build_object('id', 'a', 'text', 'a', 'text_ta', format('![](media:%s)', tests.m('o2')))),
            'media', array[tests.m('s2'), tests.m('o2')]))),
          array[tests.m('s2'), tests.m('o2')],
          'Tamil stems and options count');
select is(private.paper_media(tests.v(jsonb_build_object('stem', format('![](media:%s)', tests.m('s3')), 'media', '{}'::text[]))),
          '{}'::text[], 'a name in the text but not in media is not served');

-- ---------------------------------------------------------------- a live attempt
-- A published, open exam for B1 whose one item is a seed question rewritten to carry the images above.
create function tests.fixture() returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v uuid := gen_random_uuid();
  s uuid := gen_random_uuid();
  q record;
begin
  select qq.id, qq.current_version_id as vid into q from public.questions qq
    join public.question_versions cv on cv.id = qq.current_version_id where cv.stem like 'Seed sum 1:%';
  alter table public.question_versions disable trigger question_versions_immutable;
  update public.question_versions
     set stem = stem || format(' ![](media:%s)', tests.m('s1')),
         explanation = format('![](media:%s)', tests.m('x1')),
         media = array[tests.m('s1'), tests.m('x1'), tests.m('u1')]
   where id = q.vid;
  alter table public.question_versions enable trigger question_versions_immutable;
  insert into public.tests (id, title, owner_id, status, mode, duration_minutes, opens_at, closes_at, max_attempts,
                            marking_preset, default_marks, default_negative, answer_not_known_option, blank_penalty,
                            evaluation_mode, shuffle_questions, shuffle_options, solutions_visible)
  values (v, 'Media fixture', '00000000-0000-4000-a000-000000000011', 'draft', 'exam', 30, now() - interval '10 minutes',
          now() + interval '2 hours', 1, 'none', 1, 0, false, 0, 'teacher', false, false, true);
  insert into public.test_sections (id, test_id, title, position) values (s, v, 'Section 1', 1);
  insert into public.test_items (test_id, section_id, position, question_id, question_version_id, marks, negative_marks)
  values (v, s, 1, q.id, q.vid, 1, 0);
  insert into public.test_assignments (test_id, batch_id) values (v, '00000000-0000-4000-b000-0000000000b1');
  update public.tests set status = 'published', published_at = now() where id = v;
  return v;
end $$;
select tests.fixture() as t \gset

select tests.authenticate_as('student.s1@example.com');
select x ->> 'attempt_id' as a, x ->> 'nonce' as n from public.student_start_or_resume(:'t') x \gset

select is((select jsonb_agg(x) from jsonb_array_elements_text(public.student_get_paper(:'a', :'n') -> 'items' -> 0 -> 'media') x),
          jsonb_build_array(tests.m('s1')), 'the live paper lists the stem image only');
select ok(private.can_view_media(tests.m('s1')), 'the student may open the stem image while writing');
select ok(not private.can_view_media(tests.m('x1')), 'the student may not open the explanation image while writing');
select ok(not private.can_view_media(tests.m('u1')), 'nor an image the text never references');
select ok(public.student_get_paper(:'a', :'n')::text not like '%' || tests.m('x1') || '%',
          'the explanation image name never reaches the browser');

-- ---------------------------------------------------------------- after release
reset role;
update public.tests set closes_at = now() - interval '1 minute',
                        results_release_at = null where id = :'t';
update public.attempts set status = 'submitted', submitted_at = now() - interval '2 minutes',
                           deadline_at = now() - interval '2 minutes', started_at = now() - interval '1 hour' where id = :'a';
select private.evaluate_attempts(:'t', null);
update public.tests set evaluated_at = now(), results_released_at = now() where id = :'t';

select tests.authenticate_as('student.s1@example.com');
select ok(private.can_view_media(tests.m('x1')), 'once solutions are visible the explanation image opens');
select ok(not private.can_view_media(tests.m('u1')), 'an unreferenced image stays closed after release too');
select is((select jsonb_agg(x) from jsonb_array_elements_text(public.student_get_result(:'a') -> 'review' -> 0 -> 'media') x),
          jsonb_build_array(tests.m('s1'), tests.m('x1')), 'the review lists the stem and explanation images');

select * from finish();
rollback;
