-- SECURITY-REVIEW A7 + N2: an attempt cannot be reopened on an archived test, nor once its student could see
-- the keys and explanations.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

-- A closed, published exam for B1 with s1's submitted, graded attempt.
create function tests.rg(p_solutions boolean) returns uuid language plpgsql security definer set search_path = '' as $$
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
  values (v, 'Reopen fixture', '00000000-0000-4000-a000-000000000011', 'draft', 'exam', 30, now() - interval '3 hours',
          now() - interval '1 hour', 1, 'none', 1, 0, false, 0, 'teacher', false, false, p_solutions);
  insert into public.test_sections (id, test_id, title, position) values (s, v, 'Section 1', 1);
  insert into public.test_items (test_id, section_id, position, question_id, question_version_id, marks, negative_marks)
  values (v, s, 1, q.id, q.vid, 1, 0);
  insert into public.test_assignments (test_id, batch_id) values (v, '00000000-0000-4000-b000-0000000000b1');
  update public.tests set status = 'published', published_at = now() where id = v;
  update public.tests set results_release_at = null where id = v;
  insert into public.attempts (test_id, person_id, attempt_no, status, started_at, deadline_at, submitted_at, item_order)
  values (v, tests.person_id('student.s1@example.com'), 1, 'submitted', now() - interval '2 hours',
          now() - interval '70 minutes', now() - interval '80 minutes', array(select id from public.test_items where test_id = v));
  perform private.evaluate_attempts(v, null);
  return v;
end $$;
create function tests.att_of(p uuid) returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.attempts where test_id = p;
$$;

select tests.rg(true) as seen \gset
select tests.rg(false) as hidden \gset
select tests.rg(true) as arch \gset
update public.tests set evaluated_at = now(), results_released_at = now() where id in (:'seen', :'hidden');
update public.tests set status = 'archived' where id = :'arch';
select tests.att_of(:'seen') as a_seen, tests.att_of(:'hidden') as a_hidden, tests.att_of(:'arch') as a_arch \gset

select tests.authenticate_as('teacher.t1@example.com');
select is(tests.error_code(format($$ select public.reopen_attempt(%L, 10, 'Network failed') $$, :'a_arch')),
          'INVALID_STATE', 'an attempt on an archived test cannot be reopened');
select is(tests.error_code(format($$ select public.reopen_attempt(%L, 10, 'Network failed') $$, :'a_seen')),
          'SOLUTIONS_SEEN', 'an attempt whose student could see the solutions cannot be reopened');
select lives_ok(format($$ select public.reopen_attempt(%L, 10, 'Network failed') $$, :'a_hidden'),
                'released without solutions, it can still be reopened');
reset role;
select is((select status::text from public.attempts where id = :'a_hidden'), 'in_progress', 'and is live again');

select * from finish();
rollback;
