-- Phase 6b: results publish themselves at a set time (DECISIONS D21), and a paper closing after grading
-- flags the test for re-grading (SECURITY-REVIEW A2). Fixtures are built as superuser, like 010.
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

-- A published exam for B1 with two seed questions. Closed by default (window ended an hour ago).
create function tests.rt(p jsonb default '{}') returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v uuid := gen_random_uuid();
  s uuid := gen_random_uuid();
  r public.tests;
begin
  r := jsonb_populate_record(null::public.tests, jsonb_build_object(
         'id', v, 'title', 'Release ' || left(v::text, 8), 'owner_id', '00000000-0000-4000-a000-000000000011',
         'status', 'draft', 'mode', 'exam', 'duration_minutes', 30, 'opens_at', now() - interval '3 hours',
         'closes_at', now() - interval '1 hour', 'max_attempts', 1, 'marking_preset', 'none', 'default_marks', 1,
         'default_negative', 0, 'answer_not_known_option', false, 'blank_penalty', 0, 'evaluation_mode', 'teacher',
         'shuffle_questions', false, 'shuffle_options', false, 'solutions_visible', true, 'evaluation_runs', 0,
         'needs_reevaluation', false, 'created_at', now(), 'updated_at', now()) || p);
  insert into public.tests select r.*;
  insert into public.test_sections (id, test_id, title, position) values (s, v, 'Section 1', 1);
  insert into public.test_items (test_id, section_id, position, question_id, question_version_id, marks, negative_marks)
  select v, s, x.ord, q.id, q.current_version_id, 1, 0
    from unnest(array['Seed sum 1:%', 'Seed sum 2:%']) with ordinality x(pat, ord)
    join public.question_versions cv on cv.stem like x.pat
    join public.questions q on q.current_version_id = cv.id;
  insert into public.test_assignments (test_id, batch_id) values (v, '00000000-0000-4000-b000-0000000000b1');
  update public.tests set status = 'published', published_at = now() where id = v;
  return v;
end $$;
-- An attempt with no answers. p_state: submitted | live | expired.
create function tests.ra(p_test uuid, p_email text, p_state text default 'submitted') returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid := gen_random_uuid();
begin
  insert into public.attempts (id, test_id, person_id, attempt_no, status, started_at, deadline_at, submitted_at, item_order)
  values (v, p_test, tests.person_id(p_email), 1,
          case when p_state = 'submitted' then 'submitted' else 'in_progress' end::public.attempt_status,
          now() - interval '2 hours',
          case when p_state = 'live' then now() + interval '20 minutes' else now() - interval '70 minutes' end,
          case when p_state = 'submitted' then now() - interval '80 minutes' end,
          array(select i.id from public.test_items i where i.test_id = p_test order by i.position));
  return v;
end $$;
create function tests.rtst(p uuid) returns public.tests language sql stable security definer set search_path = '' as $$
  select * from public.tests where id = p;
$$;
create function tests.ratt(p uuid) returns public.attempts language sql stable security definer set search_path = '' as $$
  select * from public.attempts where id = p;
$$;

select has_column('public', 'tests', 'results_release_at', 'tests have a results publication time');

-- ---------------------------------------------------------------- defaults and validation
select tests.rt() as a \gset
select is((tests.rtst(:'a')).results_release_at, (tests.rtst(:'a')).closes_at + interval '30 minutes',
          'publishing an exam with no time set defaults it to the close + 30 minutes');

select tests.rt('{"mode": "practice", "evaluation_mode": "instant", "max_attempts": null}') as p \gset
select is((tests.rtst(:'p')).results_release_at, null, 'practice tests have no publication time');

select throws_ok(format($$update public.tests set results_release_at = closes_at - interval '1 minute' where id = %L$$, :'a'),
                 'P0001', 'RELEASE_BEFORE_CLOSE', 'results never publish before the close');

select tests.rt(jsonb_build_object('opens_at', now() - interval '10 minutes', 'closes_at', now() + interval '1 hour')) as o \gset
update public.tests set closes_at = closes_at + interval '10 minutes' where id = :'o';
select is((tests.rtst(:'o')).results_release_at, (tests.rtst(:'o')).closes_at + interval '30 minutes',
          'moving the close later keeps the gap to the publication time');

-- ---------------------------------------------------------------- the job
select tests.ra(:'a', 'student.s1@example.com') as a1 \gset
select tests.ra(:'a', 'student.s2@example.com') as a2 \gset
select tests.rt(jsonb_build_object('results_release_at', now() + interval '1 hour')) as f \gset
select tests.ra(:'f', 'student.s1@example.com') as f1 \gset
select tests.rt() as h \gset
update public.tests set results_release_at = null where id = :'h';
select tests.ra(:'h', 'student.s1@example.com') as h1 \gset
select tests.rt() as w \gset
select tests.ra(:'w', 'student.s1@example.com', 'live') as w1 \gset

select ok(private.auto_release_due() >= 1, 'the job publishes due tests');
select ok((tests.rtst(:'a')).evaluated_at is not null and (tests.rtst(:'a')).results_released_at is not null,
          'a due, closed test is graded and released with no teacher action');
select ok((tests.ratt(:'a1')).graded_at is not null and (tests.ratt(:'a2')).graded_at is not null,
          'every attempt of the released test is graded');
select is((select count(*)::int from public.audit_log where action = 'RESULTS_AUTO_RELEASED' and entity_id = :'a'), 1,
          'automatic publication is audited');
select is((tests.rtst(:'f')).results_released_at, null, 'a test whose publication time is still ahead stays unreleased');
select is((tests.rtst(:'h')).results_released_at, null, 'a held test (no publication time) stays unreleased');
select is((tests.rtst(:'w')).results_released_at, null, 'a test with someone still writing waits');

-- ---------------------------------------------------------------- a late paper is re-graded (A2)
select tests.ra(:'a', 'student.s3@example.com', 'expired') as a3 \gset
update public.attempts set status = 'submitted', submitted_at = now() where id = :'a3';
select ok((tests.rtst(:'a')).needs_reevaluation, 'a paper closing after grading flags the test');
select private.auto_release_due();
select ok(not (tests.rtst(:'a')).needs_reevaluation and (tests.ratt(:'a3')).graded_at is not null,
          'the job re-grades the flagged test and the late paper');

-- ---------------------------------------------------------------- teacher controls
select tests.authenticate_as('teacher.t1@example.com');
select lives_ok(format($$select public.unrelease_results(%L)$$, :'a'), 'the owner can hold results back');
reset role;
select ok((tests.rtst(:'a')).results_release_at is null and (tests.rtst(:'a')).results_released_at is null,
          'holding back clears the publication time');
select private.auto_release_due();
select is((tests.rtst(:'a')).results_released_at, null, 'the job does not publish a held test again');

select tests.authenticate_as('teacher.t1@example.com');
select lives_ok(format($$select public.update_published_test(%L, jsonb_build_object('results_release_at', %L))$$,
                       :'o', (now() + interval '5 hours')::text), 'the owner can set the time on a published test');
reset role;
select is((tests.rtst(:'o')).results_release_at, now() + interval '5 hours', 'the new publication time is stored');

select ok(not has_function_privilege('authenticated', 'private.auto_release_due()', 'execute'),
          'clients cannot run the publication job');
select is((select count(*)::int from cron.job where jobname = 'auto-release-results'), 1, 'pg_cron runs the job');

select * from finish();
rollback;
