-- Phase 5 evaluation and result visibility, per role (TEST-PLAN EVL-01..15, EVL-18, EVL-19 DB slice, REL-01..06, REL-08;
-- SEC-17; §3 matrix rows "Start evaluation, correct key, release" and "Get own result before release").
-- Fixtures are built here as superuser: closed tests get past windows, attempts are written straight into the tables
-- with answer patterns (C correct, W wrong, B blank, N "Answer not known"), so every expected mark is hand-computed.
begin;
create extension if not exists pgtap with schema extensions;
select plan(129);

create function tests.t(p text) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-e000-0000000000' || p)::uuid;
$$;
create function tests.su(p text) returns void language plpgsql security definer set search_path = '' as $$
begin execute p; end $$;
-- A published test for B1, items from the stems in order, marks = default_marks, negative = default_negative.
-- Closed by default (window ended an hour ago).
create function tests.make_test(p jsonb, p_stems text[] default array['Seed sum 1:%', 'Seed sum 2:%', 'Seed sum 3:%', 'Seed sum 4:%'])
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v uuid := gen_random_uuid();
  s uuid := gen_random_uuid();
  r public.tests;
begin
  r := jsonb_populate_record(null::public.tests, jsonb_build_object(
         'id', v, 'title', 'Fixture ' || left(v::text, 8), 'owner_id', '00000000-0000-4000-a000-000000000011',
         'status', 'draft', 'mode', 'exam', 'duration_minutes', 30, 'opens_at', now() - interval '3 hours',
         'closes_at', now() - interval '1 hour', 'max_attempts', 1, 'marking_preset', 'none', 'default_marks', 1,
         'default_negative', 0, 'answer_not_known_option', false, 'blank_penalty', 0, 'evaluation_mode', 'teacher',
         'shuffle_questions', false, 'shuffle_options', false, 'solutions_visible', true, 'evaluation_runs', 0,
         'needs_reevaluation', false, 'created_at', now(), 'updated_at', now()) || p);
  insert into public.tests select r.*;
  insert into public.test_sections (id, test_id, title, position) values (s, v, 'Section 1', 1);
  insert into public.test_items (test_id, section_id, position, question_id, question_version_id, marks, negative_marks)
  select v, s, x.ord, q.id, q.current_version_id, r.default_marks, r.default_negative
    from unnest(p_stems) with ordinality x(pat, ord)
    join public.question_versions cv on cv.stem like x.pat
    join public.questions q on q.current_version_id = cv.id;
  insert into public.test_assignments (test_id, batch_id) values (v, '00000000-0000-4000-b000-0000000000b1');
  update public.tests set status = 'published', published_at = now() where id = v;
  return v;
end $$;
create function tests.item(p_test uuid, p_pos int) returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.test_items where test_id = p_test and position = p_pos;
$$;
-- The option a "W" answer picks: the first option that is not in the version's key.
create function tests.wrong_option(p_item uuid) returns text language sql stable security definer set search_path = '' as $$
  select o ->> 'id' from public.test_items i
    join public.question_versions v on v.id = i.question_version_id
    join private.question_keys k on k.version_id = v.id, jsonb_array_elements(v.options) o
   where i.id = p_item and not (o ->> 'id') = any (k.correct_option_ids) limit 1;
$$;
create function tests.key_of(p_item uuid) returns text[] language sql stable security definer set search_path = '' as $$
  select k.correct_option_ids from public.test_items i join private.question_keys k on k.version_id = i.question_version_id
   where i.id = p_item;
$$;
-- An attempt with answers by pattern. p_state: submitted | live (in progress) | expired (in progress, past its deadline).
create function tests.add_attempt(p_test uuid, p_email text, p_pattern text, p_state text default 'submitted')
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v uuid := gen_random_uuid();
  n int;
begin
  select coalesce(max(attempt_no), 0) + 1 into n from public.attempts where test_id = p_test and person_id = tests.person_id(p_email);
  insert into public.attempts (id, test_id, person_id, attempt_no, status, started_at, deadline_at, submitted_at, item_order)
  values (v, p_test, tests.person_id(p_email), n,
          case when p_state = 'submitted' then 'submitted' else 'in_progress' end::public.attempt_status,
          now() - interval '2 hours',
          case when p_state = 'live' then now() + interval '20 minutes' else now() - interval '70 minutes' end,
          case when p_state = 'submitted' then now() - interval '80 minutes' end,
          array(select i.id from public.test_items i where i.test_id = p_test order by i.position));
  insert into public.attempt_answers (attempt_id, test_item_id, selected_option_ids, numeric_value, not_known)
  select v, i.id,
         case when q.type <> 'numeric' and x.c = 'C' then k.correct_option_ids
              when q.type <> 'numeric' and x.c = 'W' then array[tests.wrong_option(i.id)] end,
         case when q.type = 'numeric' and x.c = 'C' then k.numeric_min
              when q.type = 'numeric' and x.c = 'W' then k.numeric_max + 1 end,
         x.c = 'N'
    from public.test_items i
    join public.questions q on q.id = i.question_id
    join private.question_keys k on k.version_id = i.question_version_id
    cross join lateral (select substr(p_pattern, i.position, 1) as c) x
   where i.test_id = p_test and x.c in ('C', 'W', 'N');
  return v;
end $$;
-- Grade one raw answer on a one-item test and say whether it was correct (EVL-07, EVL-08).
create function tests.grade(p_test uuid, p_selected text[], p_numeric numeric default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v uuid := tests.add_attempt(p_test, 'student.s1@example.com', '');
begin
  insert into public.attempt_answers (attempt_id, test_item_id, selected_option_ids, numeric_value)
  values (v, tests.item(p_test, 1), p_selected, p_numeric);
  perform private.evaluate_attempts(p_test, array[v]);
  return (select is_correct from public.attempt_answers where attempt_id = v);
end $$;
create function tests.att(p_id uuid) returns public.attempts language sql stable security definer set search_path = '' as $$
  select * from public.attempts where id = p_id;
$$;
create function tests.marks(p_attempt uuid) returns numeric[] language sql stable security definer set search_path = '' as $$
  select array_agg(aa.marks_awarded order by i.position) from public.attempt_answers aa
    join public.test_items i on i.id = aa.test_item_id where aa.attempt_id = p_attempt;
$$;
create function tests.tst(p_id uuid) returns public.tests language sql stable security definer set search_path = '' as $$
  select * from public.tests where id = p_id;
$$;
create function tests.audits(p_action text, p_entity uuid) returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.audit_log where action = p_action and (entity_id = p_entity or details ->> 'test_id' = p_entity::text);
$$;
create function tests.last_audit(p_action text, p_entity uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select details from public.audit_log where action = p_action and entity_id = p_entity order by id desc limit 1;
$$;
create function tests.json_keys(p jsonb) returns setof text language sql immutable as $$
  with recursive walk(v) as (select p
    union all select c.value from walk, lateral (
      select value from jsonb_each(case when jsonb_typeof(walk.v) = 'object' then walk.v end)
      union all select value from jsonb_array_elements(case when jsonb_typeof(walk.v) = 'array' then walk.v end)) c)
  select k from walk, jsonb_object_keys(case when jsonb_typeof(v) = 'object' then v end) k;
$$;
create function tests.leaks(p jsonb) returns boolean language sql immutable as $$
  select exists (select 1 from tests.json_keys(p) k where k in ('score', 'max_score', 'is_correct', 'marks_awarded',
           'correct_option_ids', 'numeric_min', 'numeric_max', 'explanation', 'explanation_ta', 'rank', 'percentile', 'review'))
      or p::text like '%CANARY%';
$$;
create temporary table ctx (k text primary key, v jsonb) on commit drop;
grant all on ctx to authenticated;
create function tests.put(p_k text, p_v jsonb) returns void language sql as $$
  insert into ctx values (p_k, p_v) on conflict (k) do update set v = excluded.v;
$$;
create function tests.get(p_k text) returns jsonb language sql stable as $$ select v from ctx where k = p_k $$;
create function tests.uid(p_k text) returns uuid language sql stable as $$ select (v #>> '{}')::uuid from ctx where k = p_k $$;
create function tests.result(p_k text) returns jsonb language sql as $$ select public.student_get_result(tests.uid(p_k)) $$;
grant execute on all functions in schema tests to authenticated;

-- ------------------------------------------------------------ fixtures (superuser)
-- EVL-06: one test per negative mark, items single / multiple / numeric, marks 2. s1 all correct, s2 all wrong, s3 blank.
select tests.put('g0', to_jsonb(tests.make_test('{"default_marks": 2, "default_negative": 0}',
  array['Seed sum 1:%', 'Which of these are vowels%', 'A can finish a job%'])));
select tests.put('g25', to_jsonb(tests.make_test('{"default_marks": 2, "default_negative": 0.25}',
  array['Seed sum 1:%', 'Which of these are vowels%', 'A can finish a job%'])));
select tests.put('g33', to_jsonb(tests.make_test('{"default_marks": 2, "default_negative": 0.333}',
  array['Seed sum 1:%', 'Which of these are vowels%', 'A can finish a job%'])));
select tests.add_attempt(tests.uid(g), 'student.s1@example.com', 'CCC') from unnest(array['g0', 'g25', 'g33']) g;
select tests.add_attempt(tests.uid(g), 'student.s2@example.com', 'WWW') from unnest(array['g0', 'g25', 'g33']) g;
select tests.add_attempt(tests.uid(g), 'student.s3@example.com', 'BBB') from unnest(array['g0', 'g25', 'g33']) g;
select private.evaluate_attempts(tests.uid(g)) from unnest(array['g0', 'g25', 'g33']) g;

-- EVL-18: TNPSC (+1.5, wrong 0, blank −0.5, "Answer not known" 0).
select tests.put('tn', to_jsonb(tests.make_test('{"marking_preset": "tnpsc", "default_marks": 1.5, "answer_not_known_option": true, "blank_penalty": 0.5}')));
select tests.put('tn_s1', to_jsonb(tests.add_attempt(tests.uid('tn'), 'student.s1@example.com', 'CWNB')));
select private.evaluate_attempts(tests.uid('tn'));

-- EVL-07, EVL-08: one-item tests.
select tests.put('mul', to_jsonb(tests.make_test('{}', array['Which of these are vowels%'])));
select tests.put('num', to_jsonb(tests.make_test('{}', array['A can finish a job%'])));

-- The main flow: marks 1, negative 0.25. s1 CCCC, s2 CCWB, d1 CCWB, s4 WWWW (direct), s3 (direct) still "writing"
-- but past their deadline: evaluation must close them first (EVL-03).
select tests.put('flow', to_jsonb(tests.make_test('{"default_negative": 0.25}')));
select tests.su(format($$ insert into public.test_assignments (test_id, person_id) values (%L, %L), (%L, %L) $$,
  tests.uid('flow'), tests.person_id('student.s4@example.com'), tests.uid('flow'), tests.person_id('student.s3@example.com')));
select tests.put('f_s1', to_jsonb(tests.add_attempt(tests.uid('flow'), 'student.s1@example.com', 'CCCC')));
select tests.put('f_s2', to_jsonb(tests.add_attempt(tests.uid('flow'), 'student.s2@example.com', 'CCWB')));
select tests.put('f_d1', to_jsonb(tests.add_attempt(tests.uid('flow'), 'disabled.d1@example.com', 'CCWB')));
select tests.put('f_s4', to_jsonb(tests.add_attempt(tests.uid('flow'), 'student.s4@example.com', 'WWWW')));
select tests.put('f_s3', to_jsonb(tests.add_attempt(tests.uid('flow'), 'student.s3@example.com', 'CBBB', 'expired')));

-- Windows that are not over yet (EVL-02): still open; closed for B1 but one person override runs on.
select tests.put('open', to_jsonb(tests.make_test(jsonb_build_object('closes_at', now() + interval '1 hour'))));
select tests.put('ovr', to_jsonb(tests.make_test('{}')));
select tests.su(format($$ insert into public.test_person_overrides (test_id, person_id, closes_at, reason)
                          values (%L, %L, now() + interval '30 minutes', 'Hospital') $$,
                       tests.uid('ovr'), tests.person_id('student.s2@example.com')));

-- Instant mode (EVL-13, REL-04): one open now, one already closed with s1 graded.
select tests.put('inst', to_jsonb(tests.make_test(jsonb_build_object('evaluation_mode', 'instant', 'closes_at', now() + interval '2 hours'))));
select tests.put('inst2', to_jsonb(tests.make_test('{"evaluation_mode": "instant"}')));
select tests.put('i2_s1', to_jsonb(tests.add_attempt(tests.uid('inst2'), 'student.s1@example.com', 'CCWW')));
select private.evaluate_attempts(tests.uid('inst2'));

-- REL-06: a question with an image, on a released test.
select tests.su($$ select private.insert_question(private.normalise_question(jsonb_build_object(
  'type', 'single', 'subject_id', '00000000-0000-4000-c000-0000000000c1', 'stem', 'Media fixture: which shape? ![](media:11111111-2222-4333-8444-555555555555.png)',
  'media', jsonb_build_array('11111111-2222-4333-8444-555555555555.png'),
  'options', jsonb_build_array(jsonb_build_object('text', 'Square', 'correct', true), jsonb_build_object('text', 'Circle')))),
  '00000000-0000-4000-a000-000000000011') $$);
select tests.put('img', to_jsonb(tests.make_test('{}', array['Media fixture%'])));
select tests.put('img_s1', to_jsonb(tests.add_attempt(tests.uid('img'), 'student.s1@example.com', 'C')));

-- ------------------------------------------------------------ structure and the publish lock
select ok(not has_table_privilege('authenticated', 'private.test_item_key_overrides', 'SELECT'),
  'key overrides are not readable by any API role');
select is(tests.error_code(format($$ update public.test_items set status = 'dropped' where id = %L $$, tests.item(tests.uid('flow'), 1))),
  'TEST_LOCKED', 'TST-02: a published item''s status cannot change outside set_item_status');
select is(tests.error_code(format($$ select set_config('ace.item_status_change', 'on', true);
                                     update public.test_items set status = 'dropped', marks = 9 where id = %L $$,
                                  tests.item(tests.uid('flow'), 1))),
  'TEST_LOCKED', 'TST-02: even with the status flag, nothing but the status may change');

-- ------------------------------------------------------------ EVL-06, EVL-18: table-driven marks (3 dp)
select is(tests.marks(a.id), array[2, 2, 2]::numeric[], format('EVL-06 neg %s: correct single / multiple / numeric = +2', t.default_negative))
  from public.attempts a join public.tests t on t.id = a.test_id
 where a.test_id in (tests.uid('g0'), tests.uid('g25'), tests.uid('g33')) and a.person_id = tests.person_id('student.s1@example.com')
 order by t.default_negative;
select is(tests.marks(a.id), array[-t.default_negative, -t.default_negative, -t.default_negative]::numeric[],
          format('EVL-06 neg %s: wrong single / multiple / numeric = -%s', t.default_negative, t.default_negative))
  from public.attempts a join public.tests t on t.id = a.test_id
 where a.test_id in (tests.uid('g0'), tests.uid('g25'), tests.uid('g33')) and a.person_id = tests.person_id('student.s2@example.com')
 order by t.default_negative;
select is(tests.marks(a.id), array[0, 0, 0]::numeric[], format('EVL-06 neg %s: blank = 0 (no blank penalty)', t.default_negative))
  from public.attempts a join public.tests t on t.id = a.test_id
 where a.test_id in (tests.uid('g0'), tests.uid('g25'), tests.uid('g33')) and a.person_id = tests.person_id('student.s3@example.com')
 order by t.default_negative;
select is((tests.att(a.id)).score, -0.999, 'EVL-06: three wrong at −⅓ (stored 0.333) total −0.999, numeric not float')
  from public.attempts a where a.test_id = tests.uid('g33') and a.person_id = tests.person_id('student.s2@example.com');
select is(tests.marks(tests.uid('tn_s1')), array[1.5, 0, 0, -0.5]::numeric[],
  'EVL-18: TNPSC correct +1.5, wrong −0, "Answer not known" 0, blank −0.5');
select is((tests.att(tests.uid('tn_s1'))).score, 1.000, 'EVL-18: TNPSC total 1.000');
select is((select row(n_correct, n_wrong, n_unanswered)::text from public.attempts where id = tests.uid('tn_s1')), '(1,1,2)',
  'not known and blank count as unanswered, not wrong');

-- ------------------------------------------------------------ EVL-07 multi-correct, EVL-08 numeric
select ok(tests.grade(tests.uid('mul'), tests.key_of(tests.item(tests.uid('mul'), 1))), 'EVL-07: the exact set is correct');
select ok(tests.grade(tests.uid('mul'), array(select x from unnest(tests.key_of(tests.item(tests.uid('mul'), 1))) x order by x desc)),
  'EVL-07: order does not matter');
select ok(not tests.grade(tests.uid('mul'), (tests.key_of(tests.item(tests.uid('mul'), 1)))[1:1]), 'EVL-07: a subset is wrong');
select ok(not tests.grade(tests.uid('mul'), tests.key_of(tests.item(tests.uid('mul'), 1)) || tests.wrong_option(tests.item(tests.uid('mul'), 1))),
  'EVL-07: a superset (all options) is wrong');
select ok(not tests.grade(tests.uid('mul'), array[tests.wrong_option(tests.item(tests.uid('mul'), 1))]), 'EVL-07: only a wrong option is wrong');
select ok(tests.grade(tests.uid('num'), null, 2), 'EVL-08: min = max: the exact value is correct');
select ok(not tests.grade(tests.uid('num'), null, 2.0001), 'EVL-08: min = max: anything else is wrong');
select tests.su(format($$ insert into private.test_item_key_overrides (test_item_id, numeric_min, numeric_max, reason)
                          values (%L, 1.5, 2.5, 'range') $$, tests.item(tests.uid('num'), 1)));
select ok(tests.grade(tests.uid('num'), null, 1.5) and tests.grade(tests.uid('num'), null, 2.5), 'EVL-08: min and max are inclusive');
select ok(not tests.grade(tests.uid('num'), null, 2.51) and not tests.grade(tests.uid('num'), null, 1.49), 'EVL-08: just outside is wrong');
select tests.su(format($$ update private.test_item_key_overrides set numeric_min = -3, numeric_max = -1 where test_item_id = %L $$,
                       tests.item(tests.uid('num'), 1)));
select ok(tests.grade(tests.uid('num'), null, -2) and not tests.grade(tests.uid('num'), null, 2), 'EVL-08: negative ranges work');

-- ------------------------------------------------------------ EVL-01: teacher mode grades nothing on submit
select tests.authenticate_as('student.s1@example.com');
select tests.put('t1o', public.student_start_or_resume(tests.t('e3')));
select public.student_save_answers((tests.get('t1o') ->> 'attempt_id')::uuid, (tests.get('t1o') ->> 'nonce')::uuid,
  (select jsonb_agg(jsonb_build_object('item_id', i, 'selected', jsonb_build_array((tests.key_of(i::uuid))[1])))
     from jsonb_array_elements_text(public.student_get_paper((tests.get('t1o') ->> 'attempt_id')::uuid,
            (tests.get('t1o') ->> 'nonce')::uuid) -> 'items') with ordinality x(j, n),
          lateral (select (j::jsonb) ->> 'id') y(i)));
select public.student_submit((tests.get('t1o') ->> 'attempt_id')::uuid, (tests.get('t1o') ->> 'nonce')::uuid);
select is((select row(a.score, a.max_score, a.n_correct, a.graded_at)::text from tests.att((tests.get('t1o') ->> 'attempt_id')::uuid) a),
  '(,,,)', 'EVL-01: after submit in teacher mode, score, counts and graded_at are null');
select is((select count(*)::int from public.student_get_result((tests.get('t1o') ->> 'attempt_id')::uuid) r
            where r ->> 'results' = 'awaiting' and not tests.leaks(r)), 1, 'EVL-01/REL-05: the student sees only "awaiting results"');
select is((tests.att(tests.uid('f_s1'))).graded_at, null, 'EVL-01: seeded flow attempts are ungraded');

-- ------------------------------------------------------------ EVL-02, EVL-04: who may start evaluation, and when
select is(tests.error_code(format($$ select public.start_evaluation(%L) $$, tests.uid('flow'))), 'FORBIDDEN',
  'EVL-04/SEC-17: a student calling start_evaluation → FORBIDDEN');
select is(tests.error_code(format($$ select public.correct_item_key(%L, null, 'x') $$, tests.item(tests.uid('flow'), 1))), 'FORBIDDEN',
  'SEC-17: student → correct_item_key FORBIDDEN');
select is(tests.error_code(format($$ select public.release_results(%L) $$, tests.uid('flow'))), 'FORBIDDEN', 'SEC-17: student → release_results FORBIDDEN');
select is(tests.error_code(format($$ select public.test_live_status(%L) $$, tests.uid('flow'))), 'FORBIDDEN', 'SEC-17: student → test_live_status FORBIDDEN');
select is(tests.error_code(format($$ select public.get_evaluation(%L) $$, tests.uid('flow'))), 'FORBIDDEN', 'SEC-17: student → get_evaluation FORBIDDEN');
select is(tests.error_code(format($$ select public.reopen_attempt(%L, 10, 'x') $$, tests.uid('f_s1'))), 'FORBIDDEN', 'SEC-17: student → reopen_attempt FORBIDDEN');
select is(tests.error_code($$ select public.staff_dashboard() $$), 'FORBIDDEN', 'SEC-17: student → staff_dashboard FORBIDDEN');
select is(tests.error_code($$ select public.list_results() $$), 'FORBIDDEN', 'SEC-17: student → list_results FORBIDDEN');
select ok(tests.error_code($$ select private.evaluate_attempts('00000000-0000-4000-e000-0000000000e7') $$) like 'permission denied%',
  'SEC-17: a student cannot execute the grading function');

select tests.authenticate_as('pending.p1@example.com');
select is(tests.error_code(format($$ select public.start_evaluation(%L) $$, tests.uid('flow'))), 'NOT_ACTIVE', 'EVL-04: pending → NOT_ACTIVE');
select tests.authenticate_as('disabled.d1@example.com');
select is(tests.error_code(format($$ select public.start_evaluation(%L) $$, tests.uid('flow'))), 'NOT_ACTIVE', 'EVL-04: disabled → NOT_ACTIVE');
select tests.authenticate_as('teacher.t2@example.com');
select is(tests.error_code(format($$ select public.start_evaluation(%L) $$, tests.uid('flow'))), 'NOT_FOUND',
  'EVL-04: a teacher who neither owns nor teaches the test cannot see it → NOT_FOUND');
select is(tests.error_code(format($$ select public.get_evaluation(%L) $$, tests.uid('flow'))), 'NOT_FOUND', 'and cannot read its evaluation');

select tests.authenticate_as('teacher.t1@example.com');
select is(tests.error_code(format($$ select public.start_evaluation(%L) $$, tests.uid('open'))), 'TEST_NOT_CLOSED',
  'EVL-02: before the close → TEST_NOT_CLOSED');
select is(tests.error_code(format($$ select public.start_evaluation(%L) $$, tests.uid('ovr'))), 'TEST_NOT_CLOSED',
  'EVL-02: a person override that runs past the close also blocks');
select is(tests.error_code(format($$ select public.release_results(%L) $$, tests.uid('flow'))), 'NOT_EVALUATED',
  'REL-02: release before evaluation → NOT_EVALUATED');
select ok((public.get_evaluation(tests.uid('flow')) -> 'blocker') = 'null'::jsonb,
  'the evaluation screen says the closed test can be evaluated (the expired attempt does not block)');
select is((public.test_live_status(tests.uid('flow')) -> 'rows' -> 0 ->> 'state'), 'in_progress',
  'test_live_status lists who is still writing first');
select ok(not tests.leaks(public.test_live_status(tests.uid('flow'))), 'test_live_status carries no scores or keys');

-- ------------------------------------------------------------ EVL-03, EVL-12: evaluate
select tests.put('run1', public.start_evaluation(tests.uid('flow')));
select is((tests.get('run1') ->> 'graded')::int, 5, 'EVL-03: every completed attempt is graded, the expired one included');
select is((tests.att(tests.uid('f_s3'))).status::text, 'auto_submitted', 'EVL-03: the expired attempt was closed first');
select results_eq(
  format($$ select (tests.att(x)).score from unnest(array[%L, %L, %L, %L, %L]::uuid[]) x $$,
         tests.uid('f_s1'), tests.uid('f_s2'), tests.uid('f_d1'), tests.uid('f_s3'), tests.uid('f_s4')),
  $$ values (4.000::numeric(9,3)), (1.750), (1.750), (1.000), (-1.000) $$,
  'EVL-03: scores match hand-computed values (4, 1.75, 1.75, 1, −1)');
select is((tests.att(tests.uid('f_s4'))).score, -1.000, 'EVL-12: a negative total is stored as is');
select is(row((tests.tst(tests.uid('flow'))).evaluation_runs, (tests.tst(tests.uid('flow'))).evaluated_at is not null)::text, '(1,t)',
  'start_evaluation records the run and the time');
select is(tests.audits('TEST_EVALUATED', tests.uid('flow')), 1, 'EVL-04: the run is audited');

-- EVL-05: a second run (here by an admin) changes nothing but the run count.
select tests.authenticate_as('admin.a@example.com');
select tests.put('run2', public.start_evaluation(tests.uid('flow')));
select is((tests.tst(tests.uid('flow'))).evaluation_runs, 2, 'EVL-05: evaluation_runs = 2 after a second run (admin may run it)');
select is((tests.get('run2') ->> 'changed')::int, 0, 'EVL-05/EVL-12: re-evaluation is idempotent (no score changed)');
select is((tests.att(tests.uid('f_s2'))).score, 1.750, 'and the scores are the same');

-- ------------------------------------------------------------ REL-01..03: release and what students see
select tests.authenticate_as('student.s1@example.com');
select tests.put('k_f_s1', to_jsonb(tests.uid('f_s1')));
select is(tests.result('k_f_s1') ->> 'results', 'awaiting', 'REL-01: evaluated but not released → awaiting');
select ok(not tests.leaks(tests.result('k_f_s1')), 'REL-05: no score, mark or key before release');
select ok(not exists (select 1 from jsonb_array_elements(public.student_dashboard() -> 'tests') x
                       where x ? 'last_result' and x ->> 'id' in (tests.uid('flow')::text, tests.t('e8')::text)),
  'REL-05: the dashboard shows no score for evaluated-but-unreleased tests');

select tests.authenticate_as('teacher.t1@example.com');
select lives_ok(format($$ select public.release_results(%L) $$, tests.uid('flow')), 'REL-02: the owner releases after evaluation');
select is(tests.audits('RESULTS_RELEASED', tests.uid('flow')), 1, 'release is audited');

select tests.authenticate_as('student.s1@example.com');
select tests.put('r1', tests.result('k_f_s1'));
select is(tests.get('r1') ->> 'results', 'visible', 'REL-02: after release the score is visible');
select is((tests.get('r1') ->> 'score')::numeric, 4.000, 'with the right score');
select is(row(tests.get('r1') ->> 'rank', tests.get('r1') ->> 'participants', tests.get('r1') ->> 'percentile')::text, '(1,5,100.0)',
  'EVL-11: rank 1 of 5, percentile 100');
select is(tests.get('r1') ->> 'solutions', 'visible', 'REL-03: released, past the latest close and solutions on → visible');
select ok(tests.get('r1')::text like '%CANARY-EXPL-SUM-1%', 'REL-03: the review carries the explanation');
select is(jsonb_array_length(tests.get('r1') -> 'review'), 4, 'the review lists every question');
select ok(exists (select 1 from jsonb_array_elements(public.student_dashboard() -> 'tests') x
                   where x ->> 'id' = tests.uid('flow')::text and (x -> 'last_result' ->> 'score')::numeric = 4),
  'the dashboard shows the score once released');

select tests.authenticate_as('student.s2@example.com');
select tests.put('k_f_s2', to_jsonb(tests.uid('f_s2')));
select is(row(tests.result('k_f_s2') ->> 'rank', tests.result('k_f_s2') ->> 'percentile')::text, '(2,80.0)',
  'EVL-11: ties share a rank (s2 and d1 both 2nd); percentile = 4 of 5 at or below');
select is(tests.error_code(format($$ select public.student_get_result(%L) $$, tests.uid('f_s1'))), 'NOT_FOUND',
  'REL-07 (DB): a student cannot read another student''s result');
select tests.authenticate_as('student.s4@example.com');
select tests.put('k_f_s4', to_jsonb(tests.uid('f_s4')));
select is(tests.result('k_f_s4') ->> 'rank', '5', 'EVL-11: competition ranking skips after a tie (1, 2, 2, 4, 5)');

select tests.authenticate_as('teacher.t1@example.com');
select lives_ok(format($$ select public.update_published_test(%L, '{"solutions_visible": false}') $$, tests.uid('flow')),
  'the owner turns solutions off');
select tests.authenticate_as('student.s1@example.com');
select is(row(tests.result('k_f_s1') ->> 'solutions', tests.result('k_f_s1') -> 'review')::text, '(off,null)',
  'REL-03: with solutions off the review and explanations disappear');
select ok(tests.result('k_f_s1')::text not like '%CANARY%', 'and no explanation canary remains');
select tests.authenticate_as('teacher.t1@example.com');
select lives_ok(format($$ select public.update_published_test(%L, '{"solutions_visible": true}') $$, tests.uid('flow')), 'solutions back on');
select lives_ok(format($$ select public.unrelease_results(%L) $$, tests.uid('flow')), 'REL-02: unrelease');
select tests.authenticate_as('student.s1@example.com');
select is(tests.result('k_f_s1') ->> 'results', 'awaiting', 'REL-02: unreleased → hidden again');
select tests.authenticate_as('teacher.t1@example.com');
select lives_ok(format($$ select public.release_results(%L) $$, tests.uid('flow')), 'released again');

-- ------------------------------------------------------------ EVL-14: reopening after evaluation
-- SECURITY-REVIEW N2: a student who could see the solutions cannot be reopened, so they are hidden first.
select public.update_published_test(tests.uid('flow'), '{"solutions_visible": false}');
select lives_ok(format($$ select public.reopen_attempt(%L, 15, 'Network failed') $$, tests.uid('f_s2')),
  'the owner reopens s2''s attempt for 15 minutes');
select public.update_published_test(tests.uid('flow'), '{"solutions_visible": true}');
select ok((tests.tst(tests.uid('flow'))).needs_reevaluation, 'EVL-14: the test now needs re-evaluation');
select is(tests.audits('ATTEMPT_REOPENED', tests.uid('f_s2')), 1, 'the reopen is audited');
select is(tests.error_code(format($$ select public.release_results(%L) $$, tests.uid('flow'))), 'NOT_EVALUATED',
  'EVL-14: release is refused while re-evaluation is due');
select is(tests.error_code(format($$ select public.start_evaluation(%L) $$, tests.uid('flow'))), 'TEST_NOT_CLOSED',
  'EVL-02: a reopened attempt pushes the close out');
select tests.authenticate_as('student.s2@example.com');
select is(tests.result('k_f_s2') ->> 'results', 'awaiting', 'EVL-14: the reopened student sees "awaiting" until the re-run');
select tests.authenticate_as('student.s1@example.com');
select is(tests.result('k_f_s1') ->> 'results', 'visible', 'others keep their released result');
select tests.su(format($$ update public.attempts set deadline_at = now() - interval '1 minute' - private.save_grace()
                           where id = %L $$, tests.uid('f_s2')));
select tests.authenticate_as('teacher.t1@example.com');
select lives_ok(format($$ select public.start_evaluation(%L) $$, tests.uid('flow')), 'once the new deadline passes, re-evaluate');
select ok(not (tests.tst(tests.uid('flow'))).needs_reevaluation and (tests.att(tests.uid('f_s2'))).score = 1.750,
  'EVL-14: the flag clears and s2 keeps the answers they had');

-- ------------------------------------------------------------ EVL-10: key correction
select tests.put('key_before', to_jsonb(tests.key_of(tests.item(tests.uid('flow'), 1))));
select is(tests.error_code(format($$ select public.correct_item_key(%L, '{"correct_option_ids": ["nope"]}', 'x') $$,
                                  tests.item(tests.uid('flow'), 1))), 'INVALID_KEY', 'an option that is not in the question → INVALID_KEY');
select is(tests.error_code(format($$ select public.correct_item_key(%L, %L, '  ') $$, tests.item(tests.uid('flow'), 1),
                                  jsonb_build_object('correct_option_ids', jsonb_build_array(tests.wrong_option(tests.item(tests.uid('flow'), 1)))))),
  'REASON_REQUIRED', 'a key correction needs a reason');
select lives_ok(format($$ select public.correct_item_key(%L, %L, 'Printed key was wrong') $$, tests.item(tests.uid('flow'), 1),
                       jsonb_build_object('correct_option_ids', jsonb_build_array(tests.wrong_option(tests.item(tests.uid('flow'), 1))))),
  'EVL-10: the owner corrects item 1''s key');
select ok((tests.tst(tests.uid('flow'))).needs_reevaluation, 'EVL-10: the test is flagged for re-evaluation');
select is((tests.att(tests.uid('f_s1'))).score, 4.000, 'EVL-10: scores do not move until the re-run');
select is(to_jsonb(tests.key_of(tests.item(tests.uid('flow'), 1))), tests.get('key_before'), 'EVL-10: the question''s own key is untouched');
select tests.put('run4', public.start_evaluation(tests.uid('flow')));
select results_eq(
  format($$ select (tests.att(x)).score from unnest(array[%L, %L, %L, %L, %L]::uuid[]) x $$,
         tests.uid('f_s1'), tests.uid('f_s2'), tests.uid('f_d1'), tests.uid('f_s3'), tests.uid('f_s4')),
  $$ values (2.750::numeric(9,3)), (0.500), (0.500), (-0.250), (0.250) $$,
  'EVL-10: re-running changes exactly the affected scores');
select is((tests.get('run4') ->> 'changed')::int, 5, 'EVL-10: five scores changed');
select is(jsonb_array_length(tests.last_audit('TEST_EVALUATED', tests.uid('flow')) -> 'changed'), 5, 'EVL-10: and each delta is audited');
select is(tests.audits('ITEM_KEY_CORRECTED', tests.item(tests.uid('flow'), 1)), 1, 'the key correction is audited');
select lives_ok(format($$ select public.correct_item_key(%L, null, 'Back to the original') $$, tests.item(tests.uid('flow'), 1)),
  'a null key puts the question''s key back');
select lives_ok(format($$ select public.start_evaluation(%L) $$, tests.uid('flow')), 're-run');
select is((tests.att(tests.uid('f_s1'))).score, 4.000, 'and the scores return');

-- ------------------------------------------------------------ EVL-09: drop and bonus
select lives_ok(format($$ select public.set_item_status(%L, 'dropped', 'Ambiguous') $$, tests.item(tests.uid('flow'), 4)), 'drop item 4');
select lives_ok(format($$ select public.set_item_status(%L, 'bonus', 'Misprint') $$, tests.item(tests.uid('flow'), 3)), 'make item 3 a bonus');
select ok((tests.tst(tests.uid('flow'))).needs_reevaluation, 'item status changes flag the test');
select lives_ok(format($$ select public.start_evaluation(%L) $$, tests.uid('flow')), 're-run');
select results_eq(
  format($$ select (tests.att(x)).score, (tests.att(x)).max_score from unnest(array[%L, %L, %L]::uuid[]) x $$,
         tests.uid('f_s1'), tests.uid('f_s2'), tests.uid('f_s4')),
  $$ values (3.000::numeric(9,3), 3.000::numeric(9,3)), (3.000, 3.000), (0.500, 3.000) $$,
  'EVL-09: dropped item 4 counts for nobody (max 3); bonus item 3 gives everyone its mark, wrong answers included');
select is(tests.marks(tests.uid('f_s3')), array[1, 0, 1, null]::numeric[], 'EVL-09: a blank on the bonus item still gets full marks');

-- ------------------------------------------------------------ EVL-15: mode locked once attempts exist
select is(tests.error_code(format($$ select public.update_published_test(%L, '{"evaluation_mode": "instant"}') $$, tests.uid('flow'))),
  'EVALUATION_MODE_LOCKED', 'EVL-15: evaluation mode cannot change once anyone has started');

-- ------------------------------------------------------------ EVL-19 (DB): the action queue
select ok(exists (select 1 from jsonb_array_elements(public.staff_dashboard() -> 'actions') x
                   where x ->> 'test_id' = tests.t('e7')::text and x ->> 'kind' = 'evaluate'),
  'EVL-19: T-CLOSED waits for evaluation in t1''s queue');
select ok(exists (select 1 from jsonb_array_elements(public.staff_dashboard() -> 'actions') x
                   where x ->> 'test_id' = tests.t('e8')::text and x ->> 'kind' = 'release'),
  'EVL-19: T-EVALUATED waits for release');
select ok(not exists (select 1 from jsonb_array_elements(public.staff_dashboard() -> 'actions') x
                       where x ->> 'test_id' = tests.t('e9')::text),
  'EVL-19: released tests are not in the queue');
select tests.authenticate_as('teacher.t2@example.com');
select is(jsonb_array_length(public.staff_dashboard() -> 'actions'), 0, 'EVL-19: t2 sees none of t1''s tests');
select ok(not exists (select 1 from jsonb_array_elements(public.list_results() -> 'rows') x where x ->> 'id' = tests.t('e9')::text),
  'the Results hub shows t2 only their own and their batches'' tests');

-- ------------------------------------------------------------ EVL-13: instant mode
select tests.authenticate_as('student.s2@example.com');
select tests.put('i_s2', public.student_start_or_resume(tests.uid('inst')));
select tests.authenticate_as('student.s1@example.com');
select tests.put('i_s1', public.student_start_or_resume(tests.uid('inst')));
select public.student_save_answers((tests.get('i_s1') ->> 'attempt_id')::uuid, (tests.get('i_s1') ->> 'nonce')::uuid,
  jsonb_build_array(jsonb_build_object('item_id', tests.item(tests.uid('inst'), 1),
                                       'selected', to_jsonb(tests.key_of(tests.item(tests.uid('inst'), 1))))));
select tests.put('i_sub', public.student_submit((tests.get('i_s1') ->> 'attempt_id')::uuid, (tests.get('i_s1') ->> 'nonce')::uuid));
select ok(not tests.leaks(tests.get('i_sub')), 'SEC-16: the submit response carries no score, even in instant mode');
select tests.put('k_i_s1', tests.get('i_s1') -> 'attempt_id');
select is(row(tests.result('k_i_s1') ->> 'results', tests.result('k_i_s1') ->> 'score')::text, '(visible,1.000)',
  'EVL-13: in instant mode the score is visible at once');
select is(row(tests.result('k_i_s1') ->> 'solutions', tests.result('k_i_s1') -> 'review')::text, '(after_close,null)',
  'EVL-13: solutions wait for the latest close');
select ok(tests.result('k_i_s1')::text not like '%CANARY%', 'and no explanation leaks before then');
select is(row(tests.result('k_i_s1') ->> 'rank', tests.result('k_i_s1') ->> 'percentile')::text, '(1,100.0)',
  'EVL-11: a single participant ranks 1 with percentile 100');
select is((tests.att((tests.get('i_s2') ->> 'attempt_id')::uuid)).graded_at, null, 'EVL-13: only the submitted attempt was graded');

-- REL-04: an extension after someone finished hides their solutions again.
select tests.put('k_i2_s1', to_jsonb(tests.uid('i2_s1')));
select is(tests.result('k_i2_s1') ->> 'solutions', 'visible', 'REL-04: closed instant test → solutions visible');
select tests.su(format($$ insert into public.test_person_overrides (test_id, person_id, closes_at, reason)
                          values (%L, %L, now() + interval '1 hour', 'Late start') $$,
                       tests.uid('inst2'), tests.person_id('student.s2@example.com')));
select is(tests.result('k_i2_s1') ->> 'solutions', 'after_close', 'REL-04: a person override extends the close → hidden again');

-- REL-08: practice shows solutions straight after submitting.
select tests.put('p', public.student_start_or_resume(tests.t('e5')));
select public.student_submit((tests.get('p') ->> 'attempt_id')::uuid, (tests.get('p') ->> 'nonce')::uuid);
select tests.put('k_p', tests.get('p') -> 'attempt_id');
select is(tests.result('k_p') ->> 'solutions', 'visible', 'REL-08: practice solutions are visible right after submit');
select ok(tests.result('k_p')::text like '%CANARY-EXPL%', 'REL-08: with the explanations');

-- ------------------------------------------------------------ REL-06: media visibility
select tests.su(format($$ select private.evaluate_attempts(%L) $$, tests.uid('img')));
select ok(not private.can_view_media('11111111-2222-4333-8444-555555555555.png'),
  'REL-06: graded but not released → the image is not readable');
select tests.su(format($$ update public.tests set evaluated_at = now(), results_released_at = now() where id = %L $$, tests.uid('img')));
select ok(private.can_view_media('11111111-2222-4333-8444-555555555555.png'), 'REL-06: once solutions are visible it is');
select tests.authenticate_as('student.s2@example.com');
select ok(not private.can_view_media('11111111-2222-4333-8444-555555555555.png'), 'REL-06: but not for a student without an attempt');

-- ------------------------------------------------------------ the seeded fixtures (REL-07 DB side)
select tests.authenticate_as('student.s1@example.com');
select tests.put('k_seed', to_jsonb('00000000-0000-4000-f000-0000000000e9'::uuid));
select is(row(tests.result('k_seed') ->> 'score', tests.result('k_seed') ->> 'rank')::text, '(5.500,1)',
  'T-RELEASED: s1 scored 5.5 and ranks first');
select is(jsonb_array_length(tests.result('k_seed') -> 'sections'), 2, 'T-RELEASED: two sections in the breakdown');
select tests.put('k_seed8', to_jsonb('00000000-0000-4000-f000-0000000000e8'::uuid));
select is(tests.result('k_seed8') ->> 'results', 'awaiting', 'T-EVALUATED: not released → awaiting');

select * from finish();
rollback;
