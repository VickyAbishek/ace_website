-- Phase 4 taking a test, per role (TEST-PLAN ATT-01..13, ATT-24, ATT-25; SEC-05, SEC-06, SEC-16, SEC-19; §3 matrix
-- rows for attempts). Seed: T-OPEN (e3) is open for B1 (s1, s2) and s4 with 4 items, 30 min, 1 attempt; T-UPCOMING (e2)
-- opens in a day; T-DRAFT (e1) is a draft; T-TNPSC (e4) has "Answer not known"; T-PRACTICE (e5) is untimed and
-- unlimited; T-B2 (e6) is for B2 (s3). Times are moved by writing deadline_at as superuser (TEST-PLAN §1).
begin;
create extension if not exists pgtap with schema extensions;
select plan(94);

create function tests.t(p text) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-e000-0000000000' || p)::uuid;
$$;
-- Run a statement as superuser (time travel and fixtures inside this transaction only).
create function tests.su(p text) returns void language plpgsql security definer set search_path = '' as $$
begin execute p; end $$;
-- A published test for B1 built straight in the tables, like the seed. p sets any tests column; p_stems picks questions.
create function tests.make_test(p jsonb, p_stems text[] default array['Seed sum 1:%', 'Seed sum 2:%'])
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v uuid := gen_random_uuid();
  s uuid := gen_random_uuid();
  r public.tests;
begin
  r := jsonb_populate_record(null::public.tests, jsonb_build_object(
         'id', v, 'title', 'Fixture ' || left(v::text, 8), 'owner_id', '00000000-0000-4000-a000-000000000011',
         'status', 'draft', 'mode', 'exam', 'duration_minutes', 30, 'opens_at', now() - interval '1 hour',
         'closes_at', now() + interval '2 hours', 'max_attempts', 1, 'marking_preset', 'none', 'default_marks', 1,
         'default_negative', 0, 'answer_not_known_option', false, 'blank_penalty', 0, 'evaluation_mode', 'teacher',
         'shuffle_questions', false, 'shuffle_options', true, 'solutions_visible', true, 'evaluation_runs', 0,
         'needs_reevaluation', false, 'created_at', now(), 'updated_at', now()) || p);
  insert into public.tests select r.*;
  insert into public.test_sections (id, test_id, title, position) values (s, v, 'Section 1', 1);
  insert into public.test_items (test_id, section_id, position, question_id, question_version_id, marks, negative_marks)
  select v, s, row_number() over (order by x.ord), q.id, q.current_version_id, r.default_marks, r.default_negative
    from unnest(p_stems) with ordinality x(pat, ord)
    join public.question_versions cv on cv.stem like x.pat
    join public.questions q on q.current_version_id = cv.id;
  insert into public.test_assignments (test_id, batch_id) values (v, '00000000-0000-4000-b000-0000000000b1');
  update public.tests set status = 'published', published_at = now() where id = v;
  return v;
end $$;
create function tests.attempt(p_test uuid, p_email text) returns public.attempts
language sql stable security definer set search_path = '' as $$
  select * from public.attempts where test_id = p_test and person_id = tests.person_id(p_email) order by attempt_no desc limit 1;
$$;
create function tests.answer(p_item uuid) returns public.attempt_answers
language sql stable security definer set search_path = '' as $$
  select * from public.attempt_answers where test_item_id = p_item order by saved_at desc limit 1;
$$;
create function tests.not_known_count(p_attempt uuid) returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.attempt_answers where attempt_id = p_attempt and not_known;
$$;
create function tests.key_of(p_item uuid) returns text[] language sql stable security definer set search_path = '' as $$
  select k.correct_option_ids from public.test_items i join private.question_keys k on k.version_id = i.question_version_id
   where i.id = p_item;
$$;
create function tests.json_keys(p jsonb) returns setof text language sql immutable as $$
  with recursive walk(v) as (select p
    union all select c.value from walk, lateral (
      select value from jsonb_each(case when jsonb_typeof(walk.v) = 'object' then walk.v end)
      union all select value from jsonb_array_elements(case when jsonb_typeof(walk.v) = 'array' then walk.v end)) c)
  select k from walk, jsonb_object_keys(case when jsonb_typeof(v) = 'object' then v end) k;
$$;
create function tests.ans(p_item uuid, p jsonb default '{}') returns jsonb language sql immutable as $$
  select jsonb_build_array(jsonb_build_object('item_id', p_item) || p);
$$;
create function tests.reasons(p jsonb) returns text[] language sql immutable as $$
  select coalesce(array_agg(x ->> 'reason' order by x ->> 'reason'), '{}') from jsonb_array_elements(p -> 'rejected') x;
$$;
grant execute on all functions in schema tests to authenticated;

create temporary table ctx (k text primary key, v jsonb) on commit drop;
grant all on ctx to authenticated;
create function tests.put(p_k text, p_v jsonb) returns void language sql as $$
  insert into ctx values (p_k, p_v) on conflict (k) do update set v = excluded.v;
$$;
create function tests.get(p_k text) returns jsonb language sql stable as $$ select v from ctx where k = p_k $$;
create function tests.uid(p_k text) returns uuid language sql stable as $$ select (v #>> '{}')::uuid from ctx where k = p_k $$;
create function tests.save(p jsonb) returns jsonb language sql as $$
  select public.student_save_answers((tests.get('s1b') ->> 'attempt_id')::uuid, (tests.get('s1b') ->> 'nonce')::uuid, p);
$$;
grant execute on function tests.save(jsonb) to authenticated;
create function tests.mx_item(p_type text) returns uuid language sql stable as $$
  select (i ->> 'id')::uuid from jsonb_array_elements(tests.get('mxp') -> 'items') i where i ->> 'type' = p_type;
$$;
create function tests.mx_save(p jsonb) returns jsonb language sql as $$
  select public.student_save_answers((tests.get('mx') ->> 'attempt_id')::uuid, (tests.get('mx') ->> 'nonce')::uuid, p);
$$;
grant execute on all functions in schema tests to authenticated;
grant execute on all functions in schema tests to authenticated;

-- Fixtures made now, as superuser.
select tests.put('late', to_jsonb(tests.make_test(jsonb_build_object('late_entry_minutes', 15, 'opens_at', now() - interval '20 minutes'))));
select tests.put('soon', to_jsonb(tests.make_test(jsonb_build_object('closes_at', now() + interval '10 minutes'))));
select tests.put('long', to_jsonb(tests.make_test('{}')));
select tests.put('mixed', to_jsonb(tests.make_test('{"answer_not_known_option": true, "marking_preset": "tnpsc", "blank_penalty": 0.5}',
                                                   array['Seed sum 3:%', 'Which of these are vowels%', 'A can finish a job%'])));
select tests.su(format($$ insert into public.test_person_overrides (test_id, person_id, extra_minutes, reason)
                          values (%L, %L, 15, 'Power cut') $$, tests.uid('long'), tests.person_id('student.s2@example.com')));
select tests.su(format($$ insert into public.test_person_overrides (test_id, person_id, opens_at, closes_at, reason)
                          values (%L, %L, now() - interval '3 hours', now() - interval '1 hour', 'Window moved') $$,
                       tests.t('e4'), tests.person_id('student.s2@example.com')));

-- ------------------------------------------------------------ structure
select ok(not has_table_privilege('authenticated', 'public.attempts', 'INSERT')
       and not has_table_privilege('authenticated', 'public.attempts', 'UPDATE')
       and not has_table_privilege('authenticated', 'public.attempt_answers', 'INSERT')
       and not has_table_privilege('authenticated', 'public.attempt_answers', 'UPDATE')
       and not has_table_privilege('authenticated', 'public.attempt_events', 'INSERT')
       and not has_table_privilege('anon', 'public.attempts', 'SELECT'),
  'no direct writes to attempts, answers or events; anon has no grant');
select ok((select bool_and(relrowsecurity) from pg_class
            where oid in ('public.attempts'::regclass, 'public.attempt_answers'::regclass, 'public.attempt_events'::regclass)),
  'SEC-20: RLS is on for attempts, answers and events');
select is((select schedule from cron.job where jobname = 'finalize-expired-attempts'), '* * * * *',
  'ATT-11: pg_cron closes expired attempts every minute');

-- ------------------------------------------------------------ who may call the student RPCs
select tests.authenticate_as_anon();
select throws_ok($$ select public.student_dashboard() $$, '42501', null, 'SEC-11: anon cannot call student_dashboard');
select tests.authenticate_as('pending.p1@example.com');
select is(tests.error_code($$ select public.student_dashboard() $$), 'NOT_ACTIVE', 'a pending person has no dashboard');
select tests.authenticate_as('disabled.d1@example.com');
select is(tests.error_code(format($$ select public.student_start_or_resume(%L) $$, tests.t('e3'))), 'NOT_ACTIVE',
  'ATT-02: a disabled student cannot start (NOT_ACTIVE)');
select tests.authenticate_as('teacher.t1@example.com');
select is(tests.error_code($$ select public.student_dashboard() $$), 'FORBIDDEN', 'a teacher has no student dashboard');
select is(tests.error_code(format($$ select public.student_start_or_resume(%L) $$, tests.t('e3'))), 'FORBIDDEN',
  'a teacher cannot start an attempt, even on their own test');
select tests.authenticate_as('admin.a@example.com');
select is(tests.error_code(format($$ select public.student_start_or_resume(%L) $$, tests.t('e3'))), 'FORBIDDEN',
  'an admin cannot start an attempt');

-- ------------------------------------------------------------ dashboard and overview
select tests.authenticate_as('student.s1@example.com');
select tests.put('dash', public.student_dashboard());
select is((select array_agg(x ->> 'title' order by x ->> 'title') from jsonb_array_elements(tests.get('dash') -> 'tests') x
            where x ->> 'title' like 'T-%'),
  array['T-CLOSED Weekly mock 0', 'T-EVALUATED Unit test 2', 'T-INSTANT Quick check', 'T-OPEN Live mock',
        'T-PRACTICE Percentages drill', 'T-RELEASED Unit test 1', 'T-TNPSC Group 4 model test', 'T-UPCOMING Weekly mock 1'],
  's1 sees the published tests assigned to B1, not the draft or B2''s test');
select is((select x ->> 'state' from jsonb_array_elements(tests.get('dash') -> 'tests') x where x ->> 'id' = tests.t('e3')::text), 'open',
  'T-OPEN is open for s1');
select is((select x ->> 'state' from jsonb_array_elements(tests.get('dash') -> 'tests') x where x ->> 'id' = tests.t('e2')::text), 'upcoming',
  'T-UPCOMING is upcoming');
select ok(not exists (select 1 from tests.json_keys(tests.get('dash')) k
                       where k in ('correct_option_ids', 'numeric_min', 'numeric_max', 'explanation', 'stem', 'options')),
  'the dashboard carries no question content or keys');
select is((public.student_test_overview(tests.t('e3')) ->> 'questions')::int, 4, 'the overview counts the questions');
select is(tests.error_code(format($$ select public.student_test_overview(%L) $$, tests.t('e6'))), 'NOT_FOUND',
  'an unassigned test''s overview is NOT_FOUND');
select is(tests.error_code(format($$ select public.student_test_overview(%L) $$, tests.t('e1'))), 'NOT_FOUND',
  'a draft''s overview is NOT_FOUND');

-- ------------------------------------------------------------ ATT-02: refusals
select is(tests.error_code(format($$ select public.student_start_or_resume(%L) $$, tests.t('e1'))), 'NOT_AVAILABLE',
  'ATT-02: a draft cannot be started (NOT_AVAILABLE)');
select is(tests.error_code(format($$ select public.student_start_or_resume(%L) $$, tests.t('e2'))), 'NOT_OPEN',
  'ATT-02: before it opens (NOT_OPEN)');
select is(tests.error_code(format($$ select public.student_start_or_resume(%L) $$, gen_random_uuid())), 'NOT_AVAILABLE',
  'an unknown test id is NOT_AVAILABLE');
select tests.authenticate_as('student.s3@example.com');
select is(tests.error_code(format($$ select public.student_start_or_resume(%L) $$, tests.t('e3'))), 'NOT_ASSIGNED',
  'ATT-02: a student of another batch (NOT_ASSIGNED)');
select tests.authenticate_as('student.s2@example.com');
select is(tests.error_code(format($$ select public.student_start_or_resume(%L) $$, tests.t('e4'))), 'CLOSED',
  'ATT-02: after their close (CLOSED)');
select is(tests.error_code(format($$ select public.student_start_or_resume(%L) $$, tests.uid('late'))), 'LATE_ENTRY_CLOSED',
  'ATT-02: past the late-entry cutoff (LATE_ENTRY_CLOSED)');
select tests.su(format($$ update public.tests set status = 'archived' where id = %L $$, tests.uid('late')));
select is(tests.error_code(format($$ select public.student_start_or_resume(%L) $$, tests.uid('late'))), 'NOT_AVAILABLE',
  'ATT-02: an archived test (NOT_AVAILABLE)');

-- ------------------------------------------------------------ ATT-01, ATT-03: start and resume
select tests.authenticate_as('student.s1@example.com');
select tests.put('s1', public.student_start_or_resume(tests.t('e3')));
select is((tests.attempt(tests.t('e3'), 'student.s1@example.com')).status::text, 'in_progress', 'ATT-01: an attempt is in progress');
select is(cardinality((tests.attempt(tests.t('e3'), 'student.s1@example.com')).item_order), 4, 'ATT-01: the item order is persisted');
select is((select count(*)::int from jsonb_object_keys((tests.attempt(tests.t('e3'), 'student.s1@example.com')).option_order)), 4,
  'ATT-01: an option order is persisted for every item');
select ok((tests.attempt(tests.t('e3'), 'student.s1@example.com')).deadline_at
          between now() + interval '29 minutes 59 seconds' and now() + interval '30 minutes 1 second',
  'ATT-01: the deadline is start + 30 minutes');
select is((tests.get('s1') ->> 'nonce')::uuid, (tests.attempt(tests.t('e3'), 'student.s1@example.com')).session_nonce,
  'ATT-01: the nonce is returned and stored');
select tests.put('s1b', public.student_start_or_resume(tests.t('e3')));
select is(tests.get('s1b') ->> 'attempt_id', tests.get('s1') ->> 'attempt_id', 'ATT-03: starting again resumes the same attempt');
select isnt(tests.get('s1b') ->> 'nonce', tests.get('s1') ->> 'nonce', 'ATT-03: and rotates the nonce');
select is((select count(*)::int from public.student_dashboard() d, jsonb_array_elements(d -> 'tests') x
            where x ->> 'id' = tests.t('e3')::text and x ->> 'state' = 'in_progress'), 1, 'the dashboard shows it in progress');

-- ------------------------------------------------------------ ATT-05, SEC-19: the paper
select is(tests.error_code(format($$ select public.student_get_paper(%L, %L) $$, tests.get('s1') ->> 'attempt_id', tests.get('s1') ->> 'nonce')),
  'SESSION_REPLACED', 'ATT-06/SEC-06: the old nonce gets SESSION_REPLACED');
select tests.put('paper', public.student_get_paper((tests.get('s1b') ->> 'attempt_id')::uuid, (tests.get('s1b') ->> 'nonce')::uuid));
select ok(not exists (select 1 from tests.json_keys(tests.get('paper')) k
                       where k in ('correct_option_ids', 'numeric_min', 'numeric_max', 'explanation', 'explanation_ta',
                                   'is_correct', 'marks_awarded', 'score', 'topic', 'difficulty', 'tags', 'correct')),
  'ATT-05: no key, explanation, grading or classification field anywhere in the paper');
select ok(tests.get('paper')::text not like '%CANARY%', 'ATT-05: no explanation canary in the paper');
select is((select array_agg(k order by k) from jsonb_object_keys(tests.get('paper')) k),
  array['attempt', 'items', 'saved', 'sections', 'server_now', 'test'], 'SEC-19: the paper''s top-level keys are the allow-list');
select is((select array_agg(distinct k order by k) from jsonb_array_elements(tests.get('paper') -> 'items') i, jsonb_object_keys(i) k),
  array['id', 'marks', 'media', 'negative_marks', 'options', 'section_id', 'stem', 'stem_ta', 'type'],
  'SEC-19: item keys are exactly the allow-list');
select is((select array_agg(distinct k order by k) from jsonb_array_elements(tests.get('paper') -> 'items') i,
                  jsonb_array_elements(i -> 'options') o, jsonb_object_keys(o) k),
  array['id', 'text', 'text_ta'], 'SEC-19: option keys are exactly id, text, text_ta');
select is((select array_agg((i ->> 'id')::uuid order by n) from jsonb_array_elements(tests.get('paper') -> 'items') with ordinality x(i, n)),
  (tests.attempt(tests.t('e3'), 'student.s1@example.com')).item_order, 'the paper follows the attempt''s item order');
select is((select jsonb_agg(o -> 'id') from jsonb_array_elements(tests.get('paper') -> 'items' -> 0 -> 'options') o),
  (tests.attempt(tests.t('e3'), 'student.s1@example.com')).option_order -> (tests.get('paper') -> 'items' -> 0 ->> 'id'),
  'the options follow the attempt''s option order');
select tests.put('i1', tests.get('paper') -> 'items' -> 0 -> 'id');
select tests.put('i2', tests.get('paper') -> 'items' -> 1 -> 'id');
select tests.put('opts', tests.get('paper') -> 'items' -> 0 -> 'options');

-- ------------------------------------------------------------ ATT-07..09: saving
select is(tests.save(tests.ans(tests.uid('i1'), jsonb_build_object('selected', jsonb_build_array(tests.get('opts') -> 0 -> 'id')))) -> 'accepted',
  jsonb_build_array(tests.uid('i1')), 'a valid answer is accepted');
select is(tests.reasons(tests.save(jsonb_build_array(
    jsonb_build_object('item_id', tests.uid('i1'), 'selected', jsonb_build_array('nope')),
    jsonb_build_object('item_id', tests.uid('i1'), 'selected', jsonb_build_array(tests.get('opts') -> 0 -> 'id', tests.get('opts') -> 1 -> 'id')),
    jsonb_build_object('item_id', tests.uid('i2'), 'numeric', '12'),
    jsonb_build_object('item_id', (select id from public.test_items where test_id = tests.t('e4') limit 1)),
    jsonb_build_object('item_id', 'not-a-uuid'),
    jsonb_build_object('item_id', tests.uid('i2'), 'selected', 'x'),
    jsonb_build_object('item_id', tests.uid('i2'), 'marked', 'yes')))),
  array['INVALID_INPUT', 'INVALID_SELECTION', 'INVALID_SELECTION', 'TOO_MANY_OPTIONS', 'UNKNOWN_ITEM', 'UNKNOWN_ITEM', 'UNKNOWN_OPTION'],
  'ATT-08: each bad answer is rejected on its own with a reason');
select is((tests.answer(tests.uid('i1'))).selected_option_ids,
  array[tests.get('opts') -> 0 ->> 'id'], 'ATT-08: rejected entries left the saved answer alone');
select is(tests.error_code($$ select tests.save((select jsonb_agg(jsonb_build_object('item_id', gen_random_uuid())) from generate_series(1, 51))) $$),
  'TOO_MANY_ANSWERS', 'ATT-08: more than 50 answers per call is refused');
select is(tests.error_code($$ select tests.save(jsonb_build_array(jsonb_build_object('item_id', gen_random_uuid(), 'pad', repeat('x', 70000)))) $$),
  'PAYLOAD_TOO_LARGE', 'ATT-08/SEC-08: an oversized payload is refused');
select is(tests.error_code($$ select tests.save('{"item_id": 1}') $$), 'INVALID_INPUT', 'a non-array payload is refused');

-- SEC-16: right and wrong answers get identical responses.
select is(
  tests.save(tests.ans(tests.uid('i1'), jsonb_build_object('selected', to_jsonb(tests.key_of(tests.uid('i1')))))) - 'server_now',
  tests.save(tests.ans(tests.uid('i1'), jsonb_build_object('selected', jsonb_build_array(
    (select o ->> 'id' from jsonb_array_elements(tests.get('opts')) o where not (o ->> 'id') = any (tests.key_of(tests.uid('i1'))) limit 1)))))
    - 'server_now',
  'SEC-16: saving the right and a wrong option returns the same response');

-- ATT-09: clearing and marking.
select tests.save(tests.ans(tests.uid('i1'), '{"selected": null, "marked": true}'));
select ok((select a.selected_option_ids is null and a.marked_for_review from tests.answer(tests.uid('i1')) a),
  'ATT-09: clearing removes the selection and keeps the review mark');
select is((select count(*)::int from jsonb_array_elements(public.student_get_paper((tests.get('s1b') ->> 'attempt_id')::uuid,
            (tests.get('s1b') ->> 'nonce')::uuid) -> 'saved') s where (s ->> 'marked')::boolean and s -> 'selected' = 'null'), 1,
  'a resumed paper returns the saved state (marked, no answer)');
select tests.save(tests.ans(tests.uid('i2'), '{"selected": [], "time_ms": 5000}'));
select tests.save(tests.ans(tests.uid('i2'), '{"time_ms": 7000}'));
select is((tests.answer(tests.uid('i2'))).time_spent_ms, 12000, 'time spent adds up across saves');
select is(tests.error_code(format($$ select public.student_save_answers(%L, %L, '[]') $$, tests.get('s1b') ->> 'attempt_id', tests.get('s1') ->> 'nonce')),
  'SESSION_REPLACED', 'ATT-06: saving with an old nonce is refused');

-- Someone else's attempt (ATT-06, SEC-05), and staff reads.
select tests.authenticate_as('student.s2@example.com');
select is(tests.error_code(format($$ select public.student_save_answers(%L, %L, '[]') $$, tests.get('s1b') ->> 'attempt_id', tests.get('s1b') ->> 'nonce')),
  'NOT_FOUND', 'SEC-05: another student''s attempt is NOT_FOUND, even with the right nonce');
select is(tests.error_code(format($$ select public.student_get_result(%L) $$, tests.get('s1b') ->> 'attempt_id')), 'NOT_FOUND',
  'another student''s result is NOT_FOUND');
select is((select count(*)::int from public.attempts) + (select count(*)::int from public.attempt_answers)
        + (select count(*)::int from public.attempt_events), 0, 'a student reads no attempt rows directly, not even their own');
select tests.authenticate_as('teacher.t1@example.com');
select ok((select count(*) from public.attempts where test_id = tests.t('e3')) = 1
      and (select count(*) from public.attempt_answers) >= 2, 'the owner reads attempts and answers of their test');
select is(tests.error_code(format($$ select public.update_published_test(%L, '{"evaluation_mode": "instant"}') $$, tests.t('e3'))),
  'EVALUATION_MODE_LOCKED', 'once someone has started, the marking mode is locked');
select tests.authenticate_as('teacher.t2@example.com');
select is((select count(*)::int from public.attempts where test_id = tests.t('e3')), 0, 'another teacher reads none of them');
select tests.authenticate_as('admin.a@example.com');
select is((select count(*)::int from public.attempts where test_id = tests.t('e3')), 1, 'an admin reads every attempt');

-- ------------------------------------------------------------ ATT-13: events
select tests.authenticate_as('student.s1@example.com');
select is((public.student_log_events((tests.get('s1b') ->> 'attempt_id')::uuid, (tests.get('s1b') ->> 'nonce')::uuid,
            '[{"kind": "focus_lost"}, {"kind": "online", "meta": {"queued": 3}}]') ->> 'logged')::int, 2, 'events are logged');
select is(tests.error_code(format($$ select public.student_log_events(%L, %L, '[{"kind": "hacked"}]') $$, tests.get('s1b') ->> 'attempt_id', tests.get('s1b') ->> 'nonce')),
  'INVALID_EVENT', 'ATT-13: an unknown kind is refused');
select is(tests.error_code(format($$ select public.student_log_events(%L, %L, '[{"kind": "session_replaced"}]') $$, tests.get('s1b') ->> 'attempt_id', tests.get('s1b') ->> 'nonce')),
  'INVALID_EVENT', 'a client cannot forge a session_replaced event');
select is(tests.error_code(format($$ select public.student_log_events(%L, %L, %L) $$, tests.get('s1b') ->> 'attempt_id', tests.get('s1b') ->> 'nonce',
            (select jsonb_agg('{"kind": "online"}'::jsonb) from generate_series(1, 51)))),
  'TOO_MANY_EVENTS', 'ATT-13: more than 50 events per call is refused');
select is(tests.error_code(format($$ select public.student_log_events(%L, %L, '[{"kind": "online"}]') $$, tests.get('s1b') ->> 'attempt_id', tests.get('s1') ->> 'nonce')),
  'SESSION_REPLACED', 'ATT-13: events from an old nonce are refused');

-- ------------------------------------------------------------ ATT-07, ATT-11: the deadline and its grace
select tests.su(format($$ update public.attempts set deadline_at = now() - interval '29 seconds' where id = %L $$, tests.get('s1b') ->> 'attempt_id'));
select is(tests.save(tests.ans(tests.uid('i1'), '{"selected": null}')) -> 'accepted', jsonb_build_array(tests.uid('i1')),
  'ATT-07: a save 29 s after the deadline is accepted');
select tests.su(format($$ update public.attempts set deadline_at = now() - interval '31 seconds' where id = %L $$, tests.get('s1b') ->> 'attempt_id'));
select is(tests.reasons(tests.save(tests.ans(tests.uid('i1'), '{"selected": null}'))), array['DEADLINE_PASSED'],
  'ATT-07: a save 31 s after the deadline is rejected with DEADLINE_PASSED');
select is((tests.attempt(tests.t('e3'), 'student.s1@example.com')).status::text, 'auto_submitted',
  'ATT-11: and the attempt was closed lazily, as auto_submitted');
select is(public.student_get_paper((tests.get('s1b') ->> 'attempt_id')::uuid, (tests.get('s1') ->> 'nonce')::uuid) -> 'items', null,
  'a closed attempt''s paper has no items, whatever the nonce');
select is(public.student_submit((tests.get('s1b') ->> 'attempt_id')::uuid, (tests.get('s1') ->> 'nonce')::uuid) ->> 'status', 'auto_submitted',
  'ATT-10: submitting a closed attempt reports its status, even from an old session');
select is(tests.error_code(format($$ select public.student_start_or_resume(%L) $$, tests.t('e3'))), 'NO_ATTEMPTS_LEFT',
  'ATT-02: with its one attempt used (NO_ATTEMPTS_LEFT)');
select is(public.student_get_result((tests.get('s1b') ->> 'attempt_id')::uuid) ->> 'results', 'awaiting',
  'the result before release says only "awaiting"');
select ok(not exists (select 1 from tests.json_keys(public.student_get_result((tests.get('s1b') ->> 'attempt_id')::uuid)) k
                       where k in ('score', 'is_correct', 'marks_awarded', 'correct_option_ids', 'explanation')),
  'the result before release has no score or key fields');

-- ------------------------------------------------------------ ATT-04: deadlines
select tests.put('soon_a', public.student_start_or_resume(tests.uid('soon')));
select ok((tests.attempt(tests.uid('soon'), 'student.s1@example.com')).deadline_at
          between now() + interval '9 minutes 59 seconds' and now() + interval '10 minutes 1 second',
  'ATT-04: starting 10 minutes before close on a 30-minute test ends at the close');
select tests.authenticate_as('student.s2@example.com');
select tests.put('long_a', public.student_start_or_resume(tests.uid('long')));
select ok((tests.attempt(tests.uid('long'), 'student.s2@example.com')).deadline_at
          between now() + interval '44 minutes 59 seconds' and now() + interval '45 minutes 1 second',
  'ATT-04: 15 extra minutes from an override are honoured');

-- ------------------------------------------------------------ ATT-12: removed from the batch mid-attempt
select tests.su(format($$ delete from public.batch_members where person_id = %L $$, tests.person_id('student.s2@example.com')));
select is(jsonb_array_length(public.student_save_answers((tests.get('long_a') ->> 'attempt_id')::uuid, (tests.get('long_a') ->> 'nonce')::uuid,
            '[]') -> 'rejected'), 0, 'ATT-12: a student removed from the batch can still save');
select is(public.student_submit((tests.get('long_a') ->> 'attempt_id')::uuid, (tests.get('long_a') ->> 'nonce')::uuid) ->> 'status', 'submitted',
  'ATT-12: and submit');
select is(tests.error_code(format($$ select public.student_start_or_resume(%L) $$, tests.uid('mixed'))), 'NOT_ASSIGNED',
  'ATT-12: but cannot start a new attempt');

-- ------------------------------------------------------------ ATT-10: submit
select tests.authenticate_as('student.s1@example.com');
select tests.put('sub1', public.student_submit((tests.get('soon_a') ->> 'attempt_id')::uuid, (tests.get('soon_a') ->> 'nonce')::uuid));
select tests.put('sub2', public.student_submit((tests.get('soon_a') ->> 'attempt_id')::uuid, (tests.get('soon_a') ->> 'nonce')::uuid));
select is(tests.get('sub1') ->> 'status', 'submitted', 'ATT-10: submit closes the attempt');
select is(tests.get('sub2') - 'server_now', tests.get('sub1') - 'server_now', 'ATT-10: submitting again changes nothing');

-- ------------------------------------------------------------ ATT-25: Answer not known
select tests.put('mx', public.student_start_or_resume(tests.uid('mixed')));
select tests.put('mxp', public.student_get_paper((tests.get('mx') ->> 'attempt_id')::uuid, (tests.get('mx') ->> 'nonce')::uuid));
select is(tests.get('mxp') -> 'test' ->> 'answer_not_known_option', 'true', 'the paper says the test offers "Answer not known"');
select is((select jsonb_array_length(i -> 'options') from jsonb_array_elements(tests.get('mxp') -> 'items') i where i ->> 'type' = 'single'), 4,
  'ATT-25: option E is not an option row, so it can never be shuffled among them');
select is(tests.mx_save(tests.ans(tests.mx_item('single'), '{"not_known": true}')) -> 'accepted', jsonb_build_array(tests.mx_item('single')),
  'ATT-25: "Answer not known" alone is accepted on a single-correct item');
select is(tests.reasons(tests.mx_save(tests.ans(tests.mx_item('single'), jsonb_build_object('not_known', true,
            'selected', jsonb_build_array(tests.get('mxp') -> 'items' -> 0 -> 'options' -> 0 -> 'id'))))),
  array['NOT_KNOWN_WITH_ANSWER'], 'ATT-25: "Answer not known" together with a selection is rejected');
select is(tests.reasons(tests.mx_save(tests.ans(tests.mx_item('multiple'), '{"not_known": true}'))), array['NOT_KNOWN_NOT_ALLOWED'],
  'ATT-25: not allowed on a multiple-correct item');
select is(tests.mx_save(tests.ans(tests.mx_item('numeric'), '{"numeric": "-2.50"}')) -> 'accepted', jsonb_build_array(tests.mx_item('numeric')),
  'a negative decimal is a valid numeric answer');
select is(tests.reasons(tests.mx_save(jsonb_build_array(
    jsonb_build_object('item_id', tests.mx_item('numeric'), 'numeric', '1e5'),
    jsonb_build_object('item_id', tests.mx_item('numeric'), 'numeric', '2,5'),
    jsonb_build_object('item_id', tests.mx_item('numeric'), 'numeric', 'two')))),
  array['INVALID_NUMBER', 'INVALID_NUMBER', 'INVALID_NUMBER'], 'ATT-08: scientific notation, decimal commas and words are not numbers');
select is((tests.answer(tests.mx_item('numeric'))).numeric_value, -2.50::numeric,
  'the stored number is the last valid one');
select is(tests.reasons(tests.save(tests.ans(tests.uid('i1'), '{"not_known": true}'))), array['DEADLINE_PASSED'],
  'a closed attempt refuses everything (checked before the option rules)');

-- ------------------------------------------------------------ ATT-11: cron and a concurrent-looking close
select tests.su(format($$ update public.attempts set deadline_at = now() - interval '1 minute' where id = %L $$, tests.get('mx') ->> 'attempt_id'));
select tests.su($$ select private.finalize_expired() $$);
select is((tests.attempt(tests.uid('mixed'), 'student.s1@example.com')).status::text, 'auto_submitted',
  'ATT-11: finalize_expired closes an expired attempt');
select is(public.student_submit((tests.get('mx') ->> 'attempt_id')::uuid, (tests.get('mx') ->> 'nonce')::uuid) ->> 'status', 'auto_submitted',
  'ATT-10: a submit that loses the race to the cron sees one consistent end state');
select ok(tests.not_known_count((tests.get('mx') ->> 'attempt_id')::uuid) = 1,
  'ATT-10: answers saved before the deadline are kept');

-- ------------------------------------------------------------ ATT-24: practice
select tests.put('p1', public.student_start_or_resume(tests.t('e5')));
select is((tests.attempt(tests.t('e5'), 'student.s1@example.com')).deadline_at, null, 'ATT-24: an untimed open-ended practice test has no deadline');
select public.student_submit((tests.get('p1') ->> 'attempt_id')::uuid, (tests.get('p1') ->> 'nonce')::uuid);
select tests.put('p2', public.student_start_or_resume(tests.t('e5')));
select is((tests.attempt(tests.t('e5'), 'student.s1@example.com')).attempt_no, 2, 'ATT-24: practice allows another attempt');
select isnt(tests.get('p2') ->> 'attempt_id', tests.get('p1') ->> 'attempt_id', 'ATT-24: as a new row');

-- ------------------------------------------------------------ media (PLAN §6.10)
select ok(not (select private.can_view_media('00000000-0000-4000-8000-000000000000.png')),
  'a student cannot see an image that is not in their live attempt');
select tests.authenticate_as('teacher.t1@example.com');
select ok((select private.can_view_media('00000000-0000-4000-8000-000000000000.png')), 'staff can');

select * from finish();
rollback;
