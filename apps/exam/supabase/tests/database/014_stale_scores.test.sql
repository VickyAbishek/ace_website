-- SECURITY-REVIEW A4: after a key fix or a drop, students never keep seeing a stale score.
-- Instant tests re-grade at once; a released teacher-mode test is re-graded by the job even with no scheduled time.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

-- A closed, published exam for B1 with one seed question, and s1's attempt answering it correctly.
create function tests.st(p_mode text) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v uuid := gen_random_uuid();
  s uuid := gen_random_uuid();
  q record;
begin
  select qq.id, qq.current_version_id as vid into q from public.questions qq
    join public.question_versions cv on cv.id = qq.current_version_id where cv.stem like 'Seed sum 1:%';
  insert into public.tests (id, title, owner_id, status, mode, duration_minutes, opens_at, closes_at, max_attempts,
                            marking_preset, default_marks, default_negative, answer_not_known_option, blank_penalty,
                            evaluation_mode, shuffle_questions, shuffle_options, solutions_visible)
  values (v, 'Stale ' || p_mode, '00000000-0000-4000-a000-000000000011', 'draft', 'exam', 30, now() - interval '3 hours',
          now() - interval '1 hour', 1, 'none', 1, 0, false, 0, p_mode::public.evaluation_mode, false, false, true);
  insert into public.test_sections (id, test_id, title, position) values (s, v, 'Section 1', 1);
  insert into public.test_items (test_id, section_id, position, question_id, question_version_id, marks, negative_marks)
  values (v, s, 1, q.id, q.vid, 1, 0);
  insert into public.test_assignments (test_id, batch_id) values (v, '00000000-0000-4000-b000-0000000000b1');
  update public.tests set status = 'published', published_at = now() where id = v;
  update public.tests set results_release_at = null where id = v;
  insert into public.attempts (test_id, person_id, attempt_no, status, started_at, deadline_at, submitted_at, item_order)
  values (v, tests.person_id('student.s1@example.com'), 1, 'submitted', now() - interval '2 hours',
          now() - interval '70 minutes', now() - interval '80 minutes',
          array(select id from public.test_items where test_id = v));
  insert into public.attempt_answers (attempt_id, test_item_id, selected_option_ids)
  select a.id, i.id, k.correct_option_ids from public.attempts a
    join public.test_items i on i.test_id = a.test_id
    join private.question_keys k on k.version_id = i.question_version_id where a.test_id = v;
  perform private.evaluate_attempts(v, null);
  update public.tests set evaluated_at = now(), results_released_at = now() where id = v;
  return v;
end $$;
create function tests.score(p_test uuid) returns numeric language sql stable security definer set search_path = '' as $$
  select score from public.attempts where test_id = p_test;
$$;
create function tests.wrong_key(p_test uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('correct_option_ids', jsonb_build_array(o ->> 'id'))
    from public.test_items i join public.question_versions v on v.id = i.question_version_id
    join private.question_keys k on k.version_id = v.id, jsonb_array_elements(v.options) o
   where i.test_id = p_test and not (o ->> 'id') = any (k.correct_option_ids) limit 1;
$$;
create function tests.stale(p_test uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select needs_reevaluation from public.tests where id = p_test;
$$;

select tests.st('instant') as i \gset
select tests.st('teacher') as t \gset
select is(tests.score(:'i'), 1::numeric, 'fixture: the instant attempt starts with full marks');
select tests.wrong_key(:'i') as ik \gset
select tests.wrong_key(:'t') as tk \gset

select tests.authenticate_as('teacher.t1@example.com');
select public.correct_item_key((select id from public.test_items where test_id = :'i'), :'ik'::jsonb, 'Key was wrong');
select public.correct_item_key((select id from public.test_items where test_id = :'t'), :'tk'::jsonb, 'Key was wrong');
reset role;

select is(tests.score(:'i'), 0::numeric, 'an instant test re-grades as soon as the key changes');
select ok(not tests.stale(:'i'), 'and is not left flagged');
select ok(tests.stale(:'t'), 'a released teacher-mode test is flagged');
select private.auto_release_due();
select is(tests.score(:'t'), 0::numeric, 'the job re-grades a released test even with no scheduled time');
select ok(not tests.stale(:'t'), 'and clears the flag');

select * from finish();
rollback;
