-- Phase 6 reports per role (TEST-PLAN RPT-01..04, RPT-06 DB slice, RPT-08; SEC-17 for report_*; §3 matrix row "Reports").
-- Fixture "rep": 4 Maths single-correct items, +1 / −0.25, assigned to B1 plus s3 and s4 directly. Patterns per item
-- (C correct, W wrong, B blank), hand-computed:
--   s1 CCCW = 2.75 · s2 CCWB = 1.75 · d1 CCWB = 1.75 · s3 CBBB = 1 · s4 WWWC = 0.25
--   average 1.50, median 1.75, highest 2.75, lowest 0.25; ranks 1, 2, 2, 4, 5 (competition ranking).
--   Item 1 CCCCW: 80% correct, 0% skipped; top 27% (1 person, s1) right, bottom (s4) wrong → discrimination 1.
--   Item 4 WBBBC: 20% correct, 60% skipped; s1 wrong, s4 right → discrimination −1 → flagged "check key?".
begin;
create extension if not exists pgtap with schema extensions;
select plan(67);

create function tests.su(p text) returns void language plpgsql security definer set search_path = '' as $$
begin execute p; end $$;
create function tests.make_test(p jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v uuid := gen_random_uuid();
  s uuid := gen_random_uuid();
  r public.tests;
begin
  r := jsonb_populate_record(null::public.tests, jsonb_build_object(
         'id', v, 'title', 'Report fixture ' || left(v::text, 8), 'owner_id', '00000000-0000-4000-a000-000000000011',
         'status', 'draft', 'mode', 'exam', 'duration_minutes', 30, 'opens_at', now() - interval '3 hours',
         'closes_at', now() - interval '1 hour', 'max_attempts', 1, 'marking_preset', 'none', 'default_marks', 1,
         'default_negative', 0.25, 'answer_not_known_option', false, 'blank_penalty', 0, 'evaluation_mode', 'teacher',
         'shuffle_questions', false, 'shuffle_options', false, 'solutions_visible', true, 'evaluation_runs', 0,
         'needs_reevaluation', false, 'created_at', now(), 'updated_at', now()) || p);
  insert into public.tests select r.*;
  insert into public.test_sections (id, test_id, title, position) values (s, v, 'Section 1', 1);
  insert into public.test_items (test_id, section_id, position, question_id, question_version_id, marks, negative_marks)
  select v, s, x.ord, q.id, q.current_version_id, r.default_marks, r.default_negative
    from unnest(array['Seed sum 1:%', 'Seed sum 2:%', 'Seed sum 3:%', 'Seed sum 4:%']) with ordinality x(pat, ord)
    join public.question_versions cv on cv.stem like x.pat
    join public.questions q on q.current_version_id = cv.id;
  insert into public.test_assignments (test_id, batch_id) values (v, '00000000-0000-4000-b000-0000000000b1');
  update public.tests set status = 'published', published_at = now() where id = v;
  return v;
end $$;
create function tests.item(p_test uuid, p_pos int) returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.test_items where test_id = p_test and position = p_pos;
$$;
create function tests.wrong_option(p_item uuid) returns text language sql stable security definer set search_path = '' as $$
  select o ->> 'id' from public.test_items i
    join public.question_versions v on v.id = i.question_version_id
    join private.question_keys k on k.version_id = v.id, jsonb_array_elements(v.options) o
   where i.id = p_item and not (o ->> 'id') = any (k.correct_option_ids) limit 1;
$$;
create function tests.add_attempt(p_test uuid, p_email text, p_pattern text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid := gen_random_uuid();
begin
  insert into public.attempts (id, test_id, person_id, attempt_no, status, started_at, deadline_at, submitted_at, item_order)
  values (v, p_test, tests.person_id(p_email), 1, 'submitted', now() - interval '2 hours', now() - interval '70 minutes',
          now() - interval '80 minutes', array(select i.id from public.test_items i where i.test_id = p_test order by i.position));
  insert into public.attempt_answers (attempt_id, test_item_id, selected_option_ids, time_spent_ms)
  select v, i.id,
         case substr(p_pattern, i.position, 1) when 'C' then k.correct_option_ids when 'W' then array[tests.wrong_option(i.id)] end,
         10000 * i.position
    from public.test_items i join private.question_keys k on k.version_id = i.question_version_id
   where i.test_id = p_test and substr(p_pattern, i.position, 1) in ('C', 'W');
  return v;
end $$;
create function tests.json_keys(p jsonb) returns setof text language sql immutable as $$
  with recursive walk(v) as (select p
    union all select c.value from walk, lateral (
      select value from jsonb_each(case when jsonb_typeof(walk.v) = 'object' then walk.v end)
      union all select value from jsonb_array_elements(case when jsonb_typeof(walk.v) = 'array' then walk.v end)) c)
  select k from walk, jsonb_object_keys(case when jsonb_typeof(v) = 'object' then v end) k;
$$;
-- Any score or item statistic anywhere in a payload (RPT-08).
create function tests.has_scores(p jsonb) returns boolean language sql immutable as $$
  select exists (select 1 from tests.json_keys(p) k where k in ('score', 'max_score', 'average', 'median', 'highest',
           'lowest', 'percentage', 'rank', 'pct_correct', 'discrimination', 'stats', 'students', 'summary', 'histogram'));
$$;
create temporary table ctx (k text primary key, v uuid) on commit drop;
grant all on ctx to authenticated;
create function tests.put(p_k text, p_v uuid) returns void language sql as $$
  insert into ctx values (p_k, p_v) on conflict (k) do update set v = excluded.v;
$$;
create function tests.uid(p_k text) returns uuid language sql stable as $$ select v from ctx where k = p_k $$;
create function tests.rt(p_k text) returns jsonb language sql as $$ select public.report_test(tests.uid(p_k)) $$;
create function tests.ri(p_k text, p_n int) returns jsonb language sql as $$
  select x from jsonb_array_elements(public.report_items(tests.uid(p_k)) -> 'items') x where (x ->> 'number')::int = p_n;
$$;
create function tests.student(p jsonb, p_email text) returns jsonb language sql as $$
  select x from jsonb_array_elements(p -> 'students') x where (x ->> 'person_id')::uuid = tests.person_id(p_email);
$$;
grant execute on all functions in schema tests to authenticated;

-- ------------------------------------------------------------ fixtures (superuser)
select tests.put('rep', tests.make_test('{}'));
select tests.su(format($$ insert into public.test_assignments (test_id, person_id) values (%L, %L), (%L, %L) $$,
  tests.uid('rep'), tests.person_id('student.s3@example.com'), tests.uid('rep'), tests.person_id('student.s4@example.com')));
select tests.put('rep_s1', tests.add_attempt(tests.uid('rep'), 'student.s1@example.com', 'CCCW'));
select tests.put('rep_s2', tests.add_attempt(tests.uid('rep'), 'student.s2@example.com', 'CCWB'));
select tests.put('rep_d1', tests.add_attempt(tests.uid('rep'), 'disabled.d1@example.com', 'CCWB'));
select tests.put('rep_s3', tests.add_attempt(tests.uid('rep'), 'student.s3@example.com', 'CBBB'));
select tests.put('rep_s4', tests.add_attempt(tests.uid('rep'), 'student.s4@example.com', 'WWWC'));
select tests.su(format($$ insert into public.attempt_events (attempt_id, kind) values (%L, 'focus_lost'), (%L, 'focus_lost') $$,
  tests.uid('rep_s2'), tests.uid('rep_s2')));
-- "sparse": only s1 has written it, so s2 is "not attempted". Instant mode, graded on submit.
select tests.put('sparse', tests.make_test('{"evaluation_mode": "instant"}'));
select tests.add_attempt(tests.uid('sparse'), 'student.s1@example.com', 'CCCC');
select private.evaluate_attempts(tests.uid('sparse'));
-- A batch with no tests and no students (RPT-06).
select tests.su($$ insert into public.batches (id, name) values ('00000000-0000-4000-b000-0000000000be', 'B-empty') $$);

-- ------------------------------------------------------------ RPT-08: before evaluation only counts
-- Grading without "Start evaluation" (as a half-finished run would leave it) must still show nothing.
select private.evaluate_attempts(tests.uid('rep'));
select tests.authenticate_as('teacher.t1@example.com');
select is(tests.rt('rep') -> 'counts', '{"assigned": 5, "submitted": 5, "in_progress": 0, "not_started": 0}'::jsonb,
  'RPT-08: before evaluation the test report gives submission counts');
select is((tests.rt('rep') ->> 'ready')::boolean, false, 'RPT-08: and says it is not ready');
select ok(not tests.has_scores(tests.rt('rep')), 'RPT-08: with no score, summary, student table or histogram');
select ok(not tests.has_scores(public.report_items(tests.uid('rep'))), 'RPT-08: item analysis has no statistics before evaluation');
select is(jsonb_array_length(public.report_items(tests.uid('rep')) -> 'items'), 0, 'RPT-08: nor any items');
select ok(not exists (select 1 from jsonb_array_elements(public.report_person(tests.person_id('student.s4@example.com')) -> 'tests') x
                       where (x ->> 'test_id')::uuid = tests.uid('rep') and (x ? 'score') and x ->> 'score' is not null),
  'RPT-08: the student report shows no score for an unevaluated test');
select ok(not tests.has_scores(public.test_live_status(tests.uid('rep'))), 'RPT-08: test_live_status never includes scores');

select tests.su(format($$ update public.tests set evaluated_at = now(), evaluated_by = owner_id, evaluation_runs = 1 where id = %L $$,
  tests.uid('rep')));

-- ------------------------------------------------------------ RPT-01: the test report
select is((tests.rt('rep') ->> 'ready')::boolean, true, 'RPT-01: ready once evaluated');
select is(tests.rt('rep') -> 'summary',
  '{"attempted": 5, "average": 1.50, "median": 1.75, "highest": 2.75, "lowest": 0.25, "max_score": 4, "average_pct": 37.5}'::jsonb,
  'RPT-01: attempted, average, median, highest, lowest and max match the hand-computed fixture');
select is(array(select (x ->> 'rank')::int from jsonb_array_elements(tests.rt('rep') -> 'students') x),
  array[1, 2, 2, 4, 5], 'RPT-01: competition ranking (1, 2, 2, 4, 5)');
select is((tests.student(tests.rt('rep'), 'student.s1@example.com') ->> 'score')::numeric, 2.75, 'RPT-01: s1 scores 2.75');
select is((tests.student(tests.rt('rep'), 'student.s4@example.com') ->> 'percentage')::numeric, 6.3, 'RPT-01: s4 is 6.3%');
select is((tests.student(tests.rt('rep'), 'student.s2@example.com') ->> 'focus_lost')::int, 2, 'RPT-01: focus losses are counted');
select is((tests.student(tests.rt('rep'), 'student.s2@example.com') ->> 'time_ms')::bigint, 2400000::bigint,
  'RPT-01: time taken is submit minus start (40 min)');
select is(array(select (x ->> 'count')::int from jsonb_array_elements(tests.rt('rep') -> 'histogram') x),
  array[1, 0, 1, 0, 2, 0, 1, 0, 0, 0], 'RPT-01: histogram by 10% buckets (6.3, 25, 43.8 ×2, 68.8)');
select is(tests.rt('rep') -> 'sections' -> 0 ->> 'average', '1.50', 'RPT-01: section average');
select is(jsonb_array_length(tests.rt('rep') -> 'not_attempted'), 0, 'RPT-01: everyone active attempted "rep"');
select is(array(select x ->> 'full_name' from jsonb_array_elements(public.report_test(tests.uid('sparse')) -> 'not_attempted') x),
  array['Senthil Student'], 'RPT-01: the not-attempted list names active assignees with no attempt (disabled d1 left out)');
select is((public.report_test(tests.uid('sparse')) ->> 'ready')::boolean, true, 'RPT-01: an instant test is reportable once graded');

-- ------------------------------------------------------------ RPT-02: item analysis
select is(tests.ri('rep', 1) -> 'stats' ->> 'pct_correct', '80.0', 'RPT-02: item 1 is 80% correct');
select is(tests.ri('rep', 1) -> 'stats' ->> 'pct_skipped', '0.0', 'RPT-02: item 1 is 0% skipped');
select is((tests.ri('rep', 1) -> 'stats' ->> 'discrimination')::numeric, 1.000, 'RPT-02: item 1 discrimination is 1');
select is((tests.ri('rep', 1) ->> 'flagged')::boolean, false, 'RPT-02: item 1 is not flagged');
select is(tests.ri('rep', 2) -> 'stats' ->> 'pct_skipped', '20.0', 'RPT-02: item 2 is 20% skipped');
select is(tests.ri('rep', 4) -> 'stats' ->> 'pct_correct', '20.0', 'RPT-02: item 4 is 20% correct');
select is(tests.ri('rep', 4) -> 'stats' ->> 'pct_skipped', '60.0', 'RPT-02: item 4 is 60% skipped');
select is((tests.ri('rep', 4) -> 'stats' ->> 'discrimination')::numeric, -1.000, 'RPT-02: item 4 discrimination is −1');
select is((tests.ri('rep', 4) ->> 'flagged')::boolean, true, 'RPT-02: negative discrimination flags "check key?"');
select is((select (o ->> 'count')::int from jsonb_array_elements(tests.ri('rep', 1) -> 'options') o
            where o ->> 'id' = (tests.ri('rep', 1) -> 'key' -> 'correct_option_ids' ->> 0)),
  4, 'RPT-02: option distribution: four chose the key on item 1');
select is((select (o ->> 'count')::int from jsonb_array_elements(tests.ri('rep', 1) -> 'options') o
            where o ->> 'id' = tests.wrong_option(tests.item(tests.uid('rep'), 1))),
  1, 'RPT-02: and one chose the distractor');
select is((tests.ri('rep', 3) -> 'stats' ->> 'avg_time_ms')::int, 24000,
  'RPT-02: average time per item (4 × 30 s and one blank graded at 0 s)');
select is((tests.ri('rep', 3) -> 'stats' ->> 'wrong')::int, 3, 'RPT-02: wrong count');

-- ------------------------------------------------------------ RPT-03, SEC-17: who may read reports
select tests.authenticate_as('teacher.t2@example.com');
select is(tests.error_code(format($$ select public.report_test(%L) $$, tests.uid('rep'))), 'NOT_FOUND',
  'RPT-03: t2 neither owns nor teaches "rep"');
select is(tests.error_code($$ select public.report_test('00000000-0000-4000-e000-0000000000e3') $$), 'NOT_FOUND',
  'RPT-03: t2 cannot read T-OPEN''s report');
select is(tests.error_code($$ select public.report_items('00000000-0000-4000-e000-0000000000e3') $$), 'NOT_FOUND',
  'RPT-03: nor its item analysis');
select is(tests.error_code(format($$ select public.report_person(%L) $$, tests.person_id('student.s4@example.com'))), 'NOT_FOUND',
  'RPT-03: t2 cannot read s4 (no shared batch, no readable test)');
select is(tests.error_code($$ select public.report_batch('00000000-0000-4000-b000-0000000000b1') $$), 'NOT_FOUND',
  'RPT-03: t2 cannot read B1''s batch report');
select lives_ok($$ select public.report_batch('00000000-0000-4000-b000-0000000000b2') $$, 'RPT-03: t2 reads their own batch B2');
select is((select count(*)::int from jsonb_array_elements(public.find_students('Selvi') -> 'rows')), 0,
  'RPT-03: t2''s student lookup does not find B1''s s1');

select tests.authenticate_as('teacher.t1@example.com');
select lives_ok($$ select public.report_test('00000000-0000-4000-e000-0000000000e3') $$, 'RPT-03: t1 reads T-OPEN (owner)');
select is(tests.error_code($$ select public.report_test('00000000-0000-4000-e000-0000000000e6') $$), 'NOT_FOUND',
  'RPT-03: t1 cannot read T-B2');
select is(tests.error_code($$ select public.report_test('00000000-0000-4000-e000-0000000000e1') $$), 'NOT_FOUND',
  'RPT-03: a draft has no report');
select lives_ok(format($$ select public.report_person(%L) $$, tests.person_id('student.s4@example.com')),
  'RPT-03: t1 reads s4 (directly assigned to t1''s test)');
select is((select count(*)::int from jsonb_array_elements(public.find_students('Selvi') -> 'rows')), 1,
  'RPT-03: t1''s student lookup finds s1');

select tests.authenticate_as('student.s1@example.com');
select is(tests.error_code(format($$ select public.report_test(%L) $$, tests.uid('rep'))), 'FORBIDDEN', 'SEC-17: a student cannot call report_test');
select is(tests.error_code(format($$ select public.report_items(%L) $$, tests.uid('rep'))), 'FORBIDDEN', 'SEC-17: nor report_items');
select is(tests.error_code(format($$ select public.report_person(%L) $$, tests.person_id('student.s1@example.com'))), 'FORBIDDEN',
  'SEC-17: nor report_person, even for themselves');
select is(tests.error_code($$ select public.report_batch('00000000-0000-4000-b000-0000000000b1') $$), 'FORBIDDEN',
  'SEC-17: nor report_batch');
select is(tests.error_code($$ select public.find_students('Sel') $$), 'FORBIDDEN', 'SEC-17: nor find_students');

select tests.authenticate_as('pending.p1@example.com');
select is(tests.error_code(format($$ select public.report_test(%L) $$, tests.uid('rep'))), 'NOT_ACTIVE', 'a pending person gets NOT_ACTIVE');
select tests.authenticate_as('disabled.d1@example.com');
select is(tests.error_code(format($$ select public.report_test(%L) $$, tests.uid('rep'))), 'NOT_ACTIVE', 'a disabled person gets NOT_ACTIVE');
select tests.authenticate_as_anon();
select ok(tests.error_code($$ select public.report_test('00000000-0000-4000-e000-0000000000e3') $$) like 'permission denied%',
  'anon cannot execute report_test');

-- ------------------------------------------------------------ RPT-04: student and batch reports aggregate correctly
select tests.authenticate_as('teacher.t1@example.com');
select is((select x ->> 'score' from jsonb_array_elements(public.report_person(tests.person_id('student.s4@example.com')) -> 'tests') x
            where (x ->> 'test_id')::uuid = tests.uid('rep'))::numeric, 0.25, 'RPT-04: s4''s report shows their score on "rep"');
select is((select (x ->> 'rank')::int from jsonb_array_elements(public.report_person(tests.person_id('student.s4@example.com')) -> 'tests') x
            where (x ->> 'test_id')::uuid = tests.uid('rep')), 5, 'RPT-04: and their rank');
select is((select array[sum((x ->> 'questions')::int), sum((x ->> 'correct')::int), sum((x ->> 'wrong')::int), sum((x ->> 'skipped')::int)]
             from jsonb_array_elements(public.report_person(tests.person_id('student.s4@example.com')) -> 'topics') x),
  array[4, 1, 3, 0]::bigint[], 'RPT-04: topic accuracy adds up over s4''s answers (1 right, 3 wrong)');
select is((select (x ->> 'batch_average')::numeric from jsonb_array_elements(public.report_batch('00000000-0000-4000-b000-0000000000b1') -> 'tests') x
            where (x ->> 'test_id')::uuid = tests.uid('rep')), 2.08,
  'RPT-04: B1''s average on "rep" is over B1''s members only (2.75 + 1.75 + 1.75) / 3');
select is((select (x ->> 'all_average')::numeric from jsonb_array_elements(public.report_batch('00000000-0000-4000-b000-0000000000b1') -> 'tests') x
            where (x ->> 'test_id')::uuid = tests.uid('rep')), 1.50, 'RPT-04: beside everyone''s average');
select ok(exists (select 1 from jsonb_array_elements(public.report_batch('00000000-0000-4000-b000-0000000000b1') -> 'heatmap' -> 'rows') r
                   where (r ->> 'person_id')::uuid = tests.person_id('student.s1@example.com') and r -> 'cells' <> '{}'::jsonb),
  'RPT-04: the heatmap has cells for s1');

select tests.authenticate_as('admin.a@example.com');
select public.admin_anonymise(tests.person_id('disabled.d1@example.com'));
select ok(exists (select 1 from jsonb_array_elements(public.report_test(tests.uid('rep')) -> 'students') x
                   where x ->> 'full_name' = 'Removed user' and (x ->> 'score')::numeric = 1.75),
  'RPT-04: an anonymised person stays in the test report as "Removed user" with their score');
select ok(exists (select 1 from jsonb_array_elements(public.report_batch('00000000-0000-4000-b000-0000000000b1') -> 'heatmap' -> 'rows') r
                   where r ->> 'full_name' = 'Removed user'),
  'RPT-04: and in the batch heatmap');

-- Review fixes: "missed" waits for the student's own window; a teacher sees only batches they share.
select tests.su(format($$ insert into public.test_person_overrides (test_id, person_id, closes_at, reason)
                          values (%L, %L, now() + interval '1 hour', 'Fever') $$,
                       tests.uid('sparse'), tests.person_id('student.s2@example.com')));
select tests.authenticate_as('teacher.t1@example.com');
select ok(not exists (select 1 from jsonb_array_elements(public.report_person(tests.person_id('student.s2@example.com')) -> 'tests') x
                       where (x ->> 'test_id')::uuid = tests.uid('sparse')),
  'RPT-04: a test whose closing was extended for the student is not "missed" yet');
select ok(exists (select 1 from jsonb_array_elements(public.report_person(tests.person_id('student.s3@example.com')) -> 'tests') x
                   where (x ->> 'test_id')::uuid = tests.uid('rep')),
  'RPT-03: t1 reads s3 through s3''s direct assignment to t1''s test');
select is(public.report_person(tests.person_id('student.s3@example.com')) -> 'person' -> 'batches', '[]'::jsonb,
  'RPT-03: but does not learn s3''s batch (B2), which t1 is not in');
select tests.authenticate_as('admin.a@example.com');
select is(jsonb_array_length(public.report_person(tests.person_id('student.s3@example.com')) -> 'person' -> 'batches'), 1,
  'RPT-03: an admin sees every batch');

-- ------------------------------------------------------------ RPT-06: empty states
select is(public.report_batch('00000000-0000-4000-b000-0000000000be') -> 'tests', '[]'::jsonb, 'RPT-06: a batch with no tests');
select is(public.report_batch('00000000-0000-4000-b000-0000000000be') -> 'heatmap',
  '{"rows": [], "topics": []}'::jsonb, 'RPT-06: has an empty heatmap');
select is(public.report_test('00000000-0000-4000-e000-0000000000e3') -> 'counts' ->> 'submitted', '0',
  'RPT-06: a test with zero attempts reports zero submitted');

select * from finish();
rollback;
