-- Phase 3 test builder per role (TEST-PLAN TST-01..07, TST-10, TST-11; §3 matrix rows for tests; QB-04 via version_in_use).
-- Seed: t1 owns T-DRAFT (e1, draft) and the published T-UPCOMING (e2, +1 day), T-OPEN (e3, open, B1 + s4),
-- T-TNPSC (e4, open) and T-PRACTICE (e5); t2 owns T-B2 (e6, B2). Test tN uses "Seed sum" questions 2N-1 … 2N+2.
begin;
create extension if not exists pgtap with schema extensions;
select plan(108);

create function tests.t(p text) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-e000-0000000000' || p)::uuid;
$$;
create function tests.sum_q(n int) returns uuid language sql security definer set search_path = '' as $$
  select q.id from public.questions q join public.question_versions v on v.id = q.current_version_id
   where v.stem like 'Seed sum ' || n || ':%';
$$;
create function tests.first_q() returns uuid language sql security definer set search_path = '' as $$
  select q.id from public.questions q join public.question_versions v on v.id = q.current_version_id
   where v.stem like 'What is 20%%' order by q.number limit 1;
$$;
create function tests.codes(p jsonb) returns text[] language sql immutable as $$
  select coalesce(array_agg(x ->> 'code' order by x ->> 'code'), '{}') from jsonb_array_elements(p) x;
$$;
create function tests.picked(p jsonb) returns uuid[] language sql immutable as $$
  select coalesce(array_agg((x ->> 'question_id')::uuid order by x ->> 'question_id'), '{}') from jsonb_array_elements(p -> 'questions') x;
$$;
create function tests.sorted(p uuid[]) returns uuid[] language sql immutable as $$
  select coalesce(array_agg(x order by x::text), '{}') from unnest(p) x;
$$;
create function tests.item_version(p_test uuid, p_q uuid) returns uuid language sql security definer set search_path = '' as $$
  select question_version_id from public.test_items where test_id = p_test and question_id = p_q;
$$;
create function tests.ready_draft(p_title text) returns uuid language plpgsql as $$
-- A draft that passes every publish check: one item, a window, a duration and B1. Call as its owner.
declare v uuid := (public.create_test(jsonb_build_object('title', p_title)) ->> 'test_id')::uuid;
begin
  perform public.save_test_draft(v, jsonb_build_object(
    'duration_minutes', 30, 'opens_at', now() + interval '1 hour', 'closes_at', now() + interval '3 hours',
    'sections', jsonb_build_array(jsonb_build_object('title', 'A', 'items', jsonb_build_array(jsonb_build_object('question_id', tests.first_q()))))));
  perform public.set_test_assignments(v, '["00000000-0000-4000-b000-0000000000b1"]', '[]');
  return v;
end $$;
create function tests.pick(p jsonb) returns jsonb language sql as $$
  select public.pick_questions(jsonb_build_object('filters', jsonb_build_object(
    'subject_id', '00000000-0000-4000-c000-0000000000c1', 'type', 'single')) || p);
$$;
grant execute on function tests.pick(jsonb) to authenticated;
create function tests.edit_sum(n int, p_stem text) returns jsonb language sql as $$
  select public.update_question(tests.sum_q(n), (public.get_question_for_edit(tests.sum_q(n)) -> 'payload') || jsonb_build_object('stem', p_stem));
$$;
grant execute on function tests.edit_sum(int, text) to authenticated;
create function tests.window(p_test uuid, p_person uuid)
returns table (opens_at timestamptz, closes_at timestamptz, extra_minutes int, max_attempts int)
language sql stable security definer set search_path = '' as $$ select * from private.effective_window(p_test, p_person); $$;
grant execute on all functions in schema tests to authenticated;

-- ------------------------------------------------------------ structure
select ok(not has_table_privilege('anon', 'public.tests', 'SELECT'), 'anon has no grant on tests');
select ok(not has_table_privilege('authenticated', 'public.tests', 'INSERT')
       and not has_table_privilege('authenticated', 'public.tests', 'UPDATE')
       and not has_table_privilege('authenticated', 'public.test_items', 'INSERT')
       and not has_table_privilege('authenticated', 'public.test_items', 'DELETE')
       and not has_table_privilege('authenticated', 'public.test_sections', 'UPDATE')
       and not has_table_privilege('authenticated', 'public.test_assignments', 'INSERT'),
  'no direct writes: tests change only through RPCs');
select is((select provolatile::text from pg_proc where oid = 'public.preview_test(uuid)'::regprocedure), 's',
  'TST-07: preview_test is read-only (STABLE), so it cannot create an attempt');

-- ------------------------------------------------------------ students, pending, disabled, anon
select tests.authenticate_as('student.s1@example.com');
select is((select count(*)::int from public.tests) + (select count(*)::int from public.test_items)
        + (select count(*)::int from public.test_sections) + (select count(*)::int from public.test_assignments)
        + (select count(*)::int from public.test_person_overrides), 0,
  'a student reads no tests, items, sections, assignments or overrides');
select is(tests.error_code($$ select public.list_tests() $$), 'FORBIDDEN', 'a student cannot list tests');
select is(tests.error_code(format($$ select public.preview_test(%L) $$, tests.t('e3'))), 'FORBIDDEN',
  'SEC-17: a student cannot preview a test, even one assigned to them');
select is(tests.error_code($$ select public.create_test('{"title":"x"}') $$), 'FORBIDDEN', 'a student cannot create tests');
select is(tests.error_code($$ select public.pick_questions('{"count":1}') $$), 'FORBIDDEN', 'a student cannot pick questions');
select is(tests.error_code(format($$ select public.get_test(%L) $$, tests.t('e3'))), 'FORBIDDEN', 'a student cannot open a test');

select tests.authenticate_as('pending.p1@example.com');
select is(tests.error_code($$ select public.list_tests() $$), 'NOT_ACTIVE', 'pending cannot list tests');
select tests.authenticate_as('disabled.d1@example.com');
select is(tests.error_code($$ select public.create_test('{"title":"x"}') $$), 'NOT_ACTIVE', 'disabled cannot create tests');
select tests.authenticate_as_anon();
select throws_ok($$ select count(*) from public.tests $$, '42501', null, 'anon cannot read tests');
select throws_ok($$ select public.create_test('{"title":"x"}') $$, '42501', null, 'anon cannot call test RPCs');

-- ------------------------------------------------------------ who reads what (§3: own/teaches; admin all)
select tests.authenticate_as('teacher.t1@example.com');
select is((select count(*)::int from public.tests), 9, 't1 reads the nine tests they own, not t2''s');
select tests.authenticate_as('teacher.t2@example.com');
select is((select array_agg(title) from public.tests), array['T-B2 SSC warm-up'], 't2 reads only their own test');
select is(tests.error_code(format($$ select public.save_test_draft(%L, '{"title":"hijack"}') $$, tests.t('e1'))), 'NOT_FOUND',
  'TST-04: t2 cannot edit (or even see) t1''s draft');
select tests.authenticate_as('admin.a@example.com');
select is((select count(*)::int from public.tests), 10, 'an admin reads every test');

-- TST-04 with a test t1 can see but not edit: t2's draft assigned to t1's batch B1.
select tests.authenticate_as('teacher.t2@example.com');
create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
insert into ids select 't2draft', (public.create_test('{"title":"t2 shared draft"}') ->> 'test_id')::uuid;
select public.set_test_assignments((select v from ids where k = 't2draft'), '["00000000-0000-4000-b000-0000000000b1"]', '[]');
select tests.authenticate_as('teacher.t1@example.com');
select is(public.get_test((select v from ids where k = 't2draft')) -> 'test' ->> 'can_edit', 'false',
  'TST-04: t1 teaches B1, so reads t2''s draft, flagged read-only');
select is(tests.error_code(format($$ select public.save_test_draft(%L, '{"title":"x"}') $$, (select v from ids where k = 't2draft'))),
  'FORBIDDEN', 'TST-04: but cannot edit it');
select is(tests.error_code(format($$ select public.publish_test(%L) $$, (select v from ids where k = 't2draft'))),
  'FORBIDDEN', 'TST-04: nor publish it');
select tests.authenticate_as('admin.a@example.com');
select lives_ok(format($$ select public.save_test_draft(%L, '{"title":"t2 shared draft (admin edit)"}') $$, (select v from ids where k = 't2draft')),
  'TST-04: an admin can edit any draft');

-- ------------------------------------------------------------ TST-08 / TST-11 smart pick (seed usage, before anything here is published)
-- Maths single-correct: "What is 20%" and Seed sums 1-12. Published tests use sums 3-12; last used: 3-6 in a day,
-- 7-10 an hour ago, 11-12 a day ago. Sums 1-2 are only in the draft T-DRAFT, so they count as unused.
select tests.authenticate_as('teacher.t1@example.com');
select is(tests.picked(tests.pick('{"count":3,"avoid_used_days":30}')),
  tests.sorted(array[tests.first_q(), tests.sum_q(1), tests.sum_q(2)]),
  'TST-11: with enough unused questions, none used in the last 30 days is picked');
select is(tests.pick('{"count":5,"avoid_used_days":30}') - 'questions' - 'server_now',
  '{"requested":5,"matching":13,"fresh":3,"repeats":2}'::jsonb, 'TST-11: when short, it reports how many repeats it added');
select is(tests.picked(tests.pick('{"count":5,"avoid_used_days":30}')),
  tests.sorted(array[tests.first_q(), tests.sum_q(1), tests.sum_q(2), tests.sum_q(11), tests.sum_q(12)]),
  'TST-11: repeats are the least recently used');
-- "Seen" means a real attempt (Phase 6): s1 (B1) has written each published test with Seed sums 3-12.
reset role;
insert into public.attempts (test_id, person_id, attempt_no, status, started_at, submitted_at, item_order)
select t.id, tests.person_id('student.s1@example.com'), 1, 'submitted', now() - interval '1 hour', now(),
       array(select i.id from public.test_items i where i.test_id = t.id order by i.position)
  from public.tests t where t.id in (tests.t('e2'), tests.t('e3'), tests.t('e4'), tests.t('e5'));
select tests.authenticate_as('teacher.t1@example.com');
select is(tests.picked(tests.pick(jsonb_build_object('count', 3, 'avoid_seen', true, 'test_id', (select v from ids where k = 't2draft')))),
  tests.sorted(array[tests.first_q(), tests.sum_q(1), tests.sum_q(2)]),
  'TST-11: "avoid seen" skips questions B1''s students were already given');
reset role;
delete from public.attempts where person_id = tests.person_id('student.s1@example.com')
   and test_id in (tests.t('e2'), tests.t('e3'), tests.t('e4'), tests.t('e5'));
select tests.authenticate_as('teacher.t1@example.com');
select is((tests.pick(jsonb_build_object('count', 3, 'avoid_seen', true, 'test_id', (select v from ids where k = 't2draft'))) ->> 'fresh')::int,
  13, 'TST-11: a test merely assigned to the batch, with no attempt, does not count as seen');
insert into ids select 'b2only', (public.create_test('{"title":"B2 only"}') ->> 'test_id')::uuid;
select public.set_test_assignments((select v from ids where k = 'b2only'), '["00000000-0000-4000-b000-0000000000b2"]', '[]');
select is((tests.pick(jsonb_build_object('count', 3, 'avoid_seen', true, 'test_id', (select v from ids where k = 'b2only'))) ->> 'fresh')::int,
  13, 'TST-11: B2''s students have seen no Maths, so every question is fresh for them');
select ok((select p @> array[tests.sum_q(1), tests.sum_q(2)] and not tests.first_q() = any (p) and cardinality(p) = 3
             from tests.picked(tests.pick(jsonb_build_object('count', 3, 'avoid_used_days', 30,
                  'exclude_question_ids', jsonb_build_array(tests.first_q())))) p),
  'TST-08: questions already in the test are excluded (sums 1-2 plus one least-recently-used repeat)');
select is((tests.pick('{"count":200,"filters":{"subject_id":"00000000-0000-4000-c000-0000000000c1","type":"single","difficulties":[1]}}') ->> 'matching')::int,
  4, 'TST-08: difficulty filters apply');
select is(jsonb_array_length(tests.pick('{"count":200}') -> 'questions'), 13, 'TST-08: when fewer match than asked, all are returned, distinct');
select is(tests.error_code($$ select public.pick_questions('{"count":0}') $$), 'INVALID_COUNT', 'pick at least one');
select is((select (r ->> 'times_used')::int from jsonb_array_elements(public.search_questions('{"q":"Seed sum 5:"}') -> 'rows') r),
  2, 'the bank shows how many published tests use a question');

-- ------------------------------------------------------------ create and details
select tests.authenticate_as('teacher.t1@example.com');
insert into ids select 'new', (public.create_test('{"title":"  Phase 3 mock  ","mode":"exam"}') ->> 'test_id')::uuid;
select is((select title from public.tests where id = (select v from ids where k = 'new')), 'Phase 3 mock', 'create_test trims the title');
select is((select array_agg(title) from public.test_sections where test_id = (select v from ids where k = 'new')),
  array['Section 1'], 'a new test starts with one empty section');
select is(tests.error_code($$ select public.create_test('{"title":"   "}') $$), 'TITLE_REQUIRED', 'a title is required');
select is(tests.error_code(format($$ select public.save_test_draft(%L, '{"duration_minutes":0}') $$, (select v from ids where k = 'new'))),
  'INVALID_DURATION', 'duration must be 1 to 1440 minutes');
select is(tests.error_code(format($$ select public.save_test_draft(%L, '{"opens_at":"tomorrow-ish"}') $$, (select v from ids where k = 'new'))),
  'INVALID_TIME', 'a malformed time is INVALID_TIME, not a raw error');
select is(tests.error_code(format($$ select public.save_test_draft(%L, '{"mode":"quiz"}') $$, (select v from ids where k = 'new'))),
  'INVALID_INPUT', 'an unknown mode is INVALID_INPUT');
select public.save_test_draft((select v from ids where k = 'new'), '{"mode":"practice","evaluation_mode":"teacher","max_attempts":null}');
select is((select evaluation_mode::text || '/' || coalesce(max_attempts::text, 'unlimited') from public.tests where id = (select v from ids where k = 'new')),
  'instant/unlimited', 'practice forces instant marking and may be unlimited');
select public.save_test_draft((select v from ids where k = 'new'), '{"mode":"exam","evaluation_mode":"teacher"}');
select is((select max_attempts from public.tests where id = (select v from ids where k = 'new')), 1, 'back to exam: one attempt by default');

-- ------------------------------------------------------------ TST-05 marking presets
select public.save_test_draft((select v from ids where k = 'new'), '{"marking_preset":"neet","default_marks":99,"default_negative":9}');
select is((select default_marks || '/' || default_negative from public.tests where id = (select v from ids where k = 'new')),
  '4.000/1.000', 'TST-05: a preset sets the marks; the client''s numbers are ignored');
select public.save_test_draft((select v from ids where k = 'new'), '{"marking_preset":"tnpsc"}');
select is((select default_marks || '/' || default_negative || '/' || answer_not_known_option || '/' || blank_penalty
             from public.tests where id = (select v from ids where k = 'new')),
  '1.500/0.000/true/0.500', 'TST-05: TNPSC turns on option E and the blank penalty');
select public.save_test_draft((select v from ids where k = 'new'),
  '{"marking_preset":"custom","default_marks":3,"default_negative":"0.75","answer_not_known_option":false,"blank_penalty":0}');
select is((select default_marks || '/' || default_negative || '/' || answer_not_known_option from public.tests where id = (select v from ids where k = 'new')),
  '3.000/0.750/false', 'TST-05: custom takes the values given');
select is(tests.error_code(format($$ select public.save_test_draft(%L, '{"marking_preset":"jee"}') $$, (select v from ids where k = 'new'))),
  'UNKNOWN_PRESET', 'an unknown preset is refused');
select is(jsonb_array_length(public.marking_presets()), 5, 'five named presets (plus custom)');

-- Paper: two sections; one item overrides marks.
select public.save_test_draft((select v from ids where k = 'new'), jsonb_build_object('sections', jsonb_build_array(
  jsonb_build_object('title', 'Quant', 'items', jsonb_build_array(
    jsonb_build_object('question_id', tests.first_q(), 'marks', 2, 'negative_marks', 0),
    jsonb_build_object('question_id', tests.sum_q(1)))),
  jsonb_build_object('title', 'More', 'items', jsonb_build_array(jsonb_build_object('question_id', tests.sum_q(2)))))));
select is((select array_agg(i.position || ':' || s.title order by s.position, i.position)
             from public.test_items i join public.test_sections s on s.id = i.section_id where i.test_id = (select v from ids where k = 'new')),
  array['1:Quant', '2:Quant', '1:More'], 'sections and items are saved in order');
select is((select array_agg((x ->> 'marks')::numeric || '/' || (x ->> 'negative_marks')::numeric order by ord)
             from jsonb_array_elements(public.preview_test((select v from ids where k = 'new')) -> 'items') with ordinality y(x, ord)),
  array['2.000/0.000', '3.000/0.750', '3.000/0.750'], 'TST-05: per-item marks win over the preset; the rest use the default');
select is(tests.error_code(format($$ select public.save_test_draft(%L, %L) $$, (select v from ids where k = 'new'),
  jsonb_build_object('sections', jsonb_build_array(jsonb_build_object('items', jsonb_build_array(
    jsonb_build_object('question_id', tests.sum_q(1)), jsonb_build_object('question_id', tests.sum_q(1)))))))),
  'DUPLICATE_QUESTION', 'a question can appear once per test');
select is(tests.error_code(format($$ select public.save_test_draft(%L, %L) $$, (select v from ids where k = 'new'),
  jsonb_build_object('sections', jsonb_build_array(jsonb_build_object('items', jsonb_build_array(
    jsonb_build_object('question_id', gen_random_uuid()))))))),
  'UNKNOWN_QUESTION', 'an unknown question id is refused');
select is(tests.error_code(format($$ select public.save_test_draft(%L, %L) $$, (select v from ids where k = 'new'),
  jsonb_build_object('sections', jsonb_build_array(jsonb_build_object('items', jsonb_build_array(
    jsonb_build_object('question_id', tests.sum_q(1), 'marks', 1.2345))))))),
  'INVALID_MARKS', 'marks have at most three decimals');
select is((select count(*)::int from public.test_items where test_id = (select v from ids where k = 'new')), 3,
  'refused saves leave the paper as it was');

-- ------------------------------------------------------------ TST-06 assignments
select is((public.set_test_assignments((select v from ids where k = 'new'), '["00000000-0000-4000-b000-0000000000b1"]',
  '["00000000-0000-4000-a000-000000000024", "00000000-0000-4000-a000-000000000024"]') ->> 'assignments')::int, 2,
  'TST-06: assign a batch and a student (repeats collapse)');
select is(tests.error_code(format($$ select public.set_test_assignments(%L, '[]', '["00000000-0000-4000-a000-000000000012"]') $$,
  (select v from ids where k = 'new'))), 'UNKNOWN_STUDENT', 'only active students can be assigned directly');
select is(tests.error_code(format($$ select public.set_test_assignments(%L, %L, '[]') $$,
  (select v from ids where k = 'new'), jsonb_build_array(gen_random_uuid()))), 'UNKNOWN_BATCH', 'unknown batches are refused');
reset role;
select throws_ok(format($$ insert into public.test_assignments (test_id, batch_id, person_id)
  values (%L, '00000000-0000-4000-b000-0000000000b2', '00000000-0000-4000-a000-000000000023') $$, (select v from ids where k = 'new')),
  '23514', null, 'TST-06: an assignment targets exactly one of batch or person');
select throws_ok(format($$ insert into public.test_assignments (test_id, batch_id) values (%L, '00000000-0000-4000-b000-0000000000b1') $$,
  (select v from ids where k = 'new')), '23505', null, 'TST-06: the same batch twice is rejected');

-- ------------------------------------------------------------ TST-01 publish checklist
select tests.authenticate_as('teacher.t1@example.com');
insert into ids select 'empty', (public.create_test('{"title":"Empty"}') ->> 'test_id')::uuid;
select is(tests.codes(public.test_publish_checklist((select v from ids where k = 'empty')) -> 'problems'),
  array['EMPTY_SECTION', 'NO_ASSIGNMENT', 'NO_DURATION', 'NO_ITEMS', 'WINDOW_MISSING'],
  'TST-01: an empty test lists every missing piece');
select is(tests.error_code(format($$ select public.publish_test(%L) $$, (select v from ids where k = 'empty'))), 'PUBLISH_BLOCKED',
  'TST-01: and cannot be published');
insert into ids select 'ready', tests.ready_draft('Ready');
select is(tests.codes(public.test_publish_checklist((select v from ids where k = 'ready')) -> 'problems'), '{}'::text[],
  'a complete draft has no problems');
select public.save_test_draft((select v from ids where k = 'ready'), jsonb_build_object('closes_at', now() + interval '30 minutes'));
select is(tests.codes(public.test_publish_checklist((select v from ids where k = 'ready')) -> 'problems'), array['WINDOW_INVALID'],
  'TST-01: closes at or before opening');
select public.save_test_draft((select v from ids where k = 'ready'), jsonb_build_object('opens_at', now() - interval '2 hours',
  'closes_at', now() - interval '1 hour'));
select is(tests.codes(public.test_publish_checklist((select v from ids where k = 'ready')) -> 'problems'), array['WINDOW_PAST'],
  'TST-01: a window that already closed');
select public.save_test_draft((select v from ids where k = 'ready'), jsonb_build_object('opens_at', now() + interval '1 hour',
  'closes_at', now() + interval '3 hours', 'mode', 'exam', 'duration_minutes', null));
select is(tests.codes(public.test_publish_checklist((select v from ids where k = 'ready')) -> 'problems'), array['NO_DURATION'],
  'TST-01: an exam without a duration');
select public.save_test_draft((select v from ids where k = 'ready'), '{"duration_minutes":30}');
select public.set_question_archived(tests.first_q(), true);
select is(public.test_publish_checklist((select v from ids where k = 'ready')) -> 'problems' -> 0 ->> 'code', 'ARCHIVED_QUESTION',
  'TST-01: an archived question blocks publishing (edge case: archived while in a draft)');
select public.set_question_archived(tests.first_q(), false);
reset role;
create temp table saved_key as select k.* from private.question_keys k join public.questions q on q.current_version_id = k.version_id
  where q.id = tests.first_q();
delete from private.question_keys k using public.questions q where q.current_version_id = k.version_id and q.id = tests.first_q();
select tests.authenticate_as('teacher.t1@example.com');
select is(tests.codes(public.test_publish_checklist((select v from ids where k = 'ready')) -> 'problems'), array['MISSING_KEY'],
  'TST-01: a question without a key');
reset role;
insert into private.question_keys select * from saved_key;
select tests.authenticate_as('teacher.t1@example.com');
select set_test_assignments.* from public.set_test_assignments((select v from ids where k = 'ready'), '[]', '[]') set_test_assignments;
select is(tests.codes(public.test_publish_checklist((select v from ids where k = 'ready')) -> 'problems'), array['NO_ASSIGNMENT'],
  'TST-01: nobody assigned');
select public.set_test_assignments((select v from ids where k = 'ready'), '["00000000-0000-4000-b000-0000000000b1"]', '[]');
select lives_ok(format($$ select public.publish_test(%L) $$, (select v from ids where k = 'ready')), 'a complete draft publishes');
select is((select status::text || '/' || (published_at is not null)::text || '/' || (select marks || '/' || negative_marks from public.test_items i where i.test_id = t.id)
             from public.tests t where id = (select v from ids where k = 'ready')),
  'published/true/1.000/0.000', 'publishing freezes the default marks into the items');
select is(tests.error_code(format($$ select public.publish_test(%L) $$, (select v from ids where k = 'ready'))), 'INVALID_STATE',
  'publishing twice is refused');

-- ------------------------------------------------------------ TST-02 the lock holds on every path
select is(tests.error_code(format($$ select public.save_test_draft(%L, '{"title":"x"}') $$, (select v from ids where k = 'ready'))),
  'TEST_LOCKED', 'TST-02: the builder RPC refuses a published test');
select is(tests.error_code(format($$ select public.set_test_assignments(%L, '[]', '[]') $$, (select v from ids where k = 'ready'))),
  'TEST_LOCKED', 'TST-02: assignments cannot be replaced (or removed) after publishing');
select is(tests.error_code(format($$ select public.delete_test(%L) $$, (select v from ids where k = 'ready'))), 'TEST_LOCKED',
  'a published test cannot be deleted');
reset role;
select is(tests.error_code(format($$ insert into public.test_items (test_id, section_id, position, question_id, question_version_id)
    select %1$L, s.id, 9, q.id, q.current_version_id from public.test_sections s, public.questions q
     where s.test_id = %1$L and q.id = %2$L $$, (select v from ids where k = 'ready'), tests.sum_q(1))),
  'TEST_LOCKED', 'TST-02: even the database owner cannot add an item');
select is(tests.error_code(format($$ update public.test_items set marks = 99 where test_id = %L $$, (select v from ids where k = 'ready'))),
  'TEST_LOCKED', 'TST-02: or change marks');
select is(tests.error_code(format($$ delete from public.test_items where test_id = %L $$, (select v from ids where k = 'ready'))),
  'TEST_LOCKED', 'TST-02: or delete an item');
select is(tests.error_code(format($$ update public.test_sections set title = 'x' where test_id = %L $$, (select v from ids where k = 'ready'))),
  'TEST_LOCKED', 'TST-02: or edit a section');
select is(tests.error_code(format($$ delete from public.test_assignments where test_id = %L $$, (select v from ids where k = 'ready'))),
  'TEST_LOCKED', 'TST-02: or remove an assignment');
select is(tests.error_code(format($$ update public.tests set default_negative = 1 where id = %L $$, (select v from ids where k = 'ready'))),
  'TEST_LOCKED', 'TST-02: or change the marking scheme');
select is(tests.error_code(format($$ update public.tests set status = 'draft' where id = %L $$, (select v from ids where k = 'ready'))),
  'TEST_LOCKED', 'a published test never returns to draft');
select isnt(tests.error_code($$ truncate public.test_items $$), null, 'TST-02: or truncate items (the lock trigger, or since Phase 4 the answers that reference them)');

-- ------------------------------------------------------------ versions: used in a published test → new version (QB-04 seam)
select tests.authenticate_as('teacher.t1@example.com');
select is(tests.edit_sum(1, 'Seed sum 1: what is 1 + 1 (edited)?') ->> 'new_version', 'false',
  'a question only in drafts is edited in place');
insert into ids select 'v3', tests.item_version(tests.t('e2'), tests.sum_q(3));
select is(tests.edit_sum(3, 'Seed sum 3: what is 3 + 3 (edited)?') ->> 'new_version', 'true',
  'QB-04: a question in a published test gets a new version');
select is(tests.item_version(tests.t('e2'), tests.sum_q(3)), (select v from ids where k = 'v3'), 'QB-04: the published test keeps the old version');
select isnt(tests.item_version(tests.t('e1'), tests.sum_q(3)), (select current_version_id from public.questions where id = tests.sum_q(3)),
  'the draft T-DRAFT still points at the old version until it is saved or published');
select public.save_test_draft(tests.t('e1'), jsonb_build_object('duration_minutes', 30, 'opens_at', now() + interval '1 day',
  'closes_at', now() + interval '2 days'));
select public.set_test_assignments(tests.t('e1'), '["00000000-0000-4000-b000-0000000000b1"]', '[]');
select public.publish_test(tests.t('e1'));
select is(tests.item_version(tests.t('e1'), tests.sum_q(3)), (select current_version_id from public.questions where id = tests.sum_q(3)),
  'publishing re-pins a draft to the latest version');

-- ------------------------------------------------------------ TST-03 what may change after publishing
select lives_ok(format($$ select public.update_published_test(%L, %L) $$, tests.t('e3'),
  jsonb_build_object('closes_at', now() + interval '3 hours', 'title', 'T-OPEN Live mock (extended)')),
  'TST-03: extend the close and rename');
select is(tests.error_code(format($$ select public.update_published_test(%L, %L) $$, tests.t('e3'),
  jsonb_build_object('closes_at', now() + interval '1 hour'))), 'WINDOW_SHORTEN_LOCKED',
  'TST-03: an open test cannot close earlier');
select is(tests.error_code(format($$ select public.update_published_test(%L, %L) $$, tests.t('e2'),
  jsonb_build_object('closes_at', now() - interval '1 minute'))), 'WINDOW_INVALID', 'TST-03: or close before now');
select lives_ok(format($$ select public.update_published_test(%L, %L) $$, tests.t('e2'),
  jsonb_build_object('closes_at', now() + interval '1 day 1 hour')), 'a test that has not opened may be shortened (above now)');
select is(tests.error_code(format($$ select public.update_published_test(%L, '{"default_marks":5}') $$, tests.t('e3'))), 'TEST_LOCKED',
  'TST-03: marks cannot change');
select is(tests.error_code(format($$ select public.update_published_test(%L, '{"add_batch_ids":[], "sections":[]}') $$, tests.t('e3'))),
  'TEST_LOCKED', 'TST-03: nor the paper');
select is(tests.error_code(format($$ select public.update_published_test(%L, '{"evaluation_mode":"teacher"}') $$, tests.t('e5'))),
  'EVALUATION_MODE_LOCKED', 'practice stays instant');

-- ------------------------------------------------------------ TST-10 per-person overrides (before B2 is added below)
select is(tests.error_code(format($$ select public.set_person_override(%L, %L, '{"extra_minutes":10,"reason":"x"}') $$,
  tests.t('e3'), tests.person_id('student.s3@example.com'))), 'NOT_ASSIGNED', 'overrides are for assigned students only');
select is(tests.error_code(format($$ select public.set_person_override(%L, %L, '{"extra_minutes":10}') $$,
  tests.t('e3'), tests.person_id('student.s1@example.com'))), 'REASON_REQUIRED', 'an override needs a reason');
select is(tests.error_code(format($$ select public.set_person_override(%L, %L, '{"reason":"nothing"}') $$,
  tests.t('e3'), tests.person_id('student.s1@example.com'))), 'OVERRIDE_EMPTY', 'an override must change something');
select public.set_person_override(tests.t('e3'), tests.person_id('student.s1@example.com'),
  jsonb_build_object('extra_minutes', 15, 'extra_attempts', 1, 'closes_at', now() + interval '5 hours', 'reason', 'Power cut'));
select is((select extra_minutes || '/' || max_attempts || '/' || (closes_at > now() + interval '4 hours')::text
             from tests.window(tests.t('e3'), tests.person_id('student.s1@example.com'))),
  '15/2/true', 'TST-10: s1 gets extra minutes, an extra attempt and a later close');
select is((select extra_minutes || '/' || max_attempts || '/' || (closes_at < now() + interval '4 hours')::text
             from tests.window(tests.t('e3'), tests.person_id('student.s2@example.com'))),
  '0/1/true', 'TST-10: s2 in the same batch is unaffected');
select is((select jsonb_agg(r ->> 'full_name' order by r ->> 'full_name') from jsonb_array_elements(public.test_assignees(tests.t('e3')) -> 'rows') r),
  '["Selvi Student", "Senthil Student", "Suresh Student"]'::jsonb, 'assignees: B1''s active students plus s4 directly');
select public.clear_person_override(tests.t('e3'), tests.person_id('student.s1@example.com'));
select is((select extra_minutes from tests.window(tests.t('e3'), tests.person_id('student.s1@example.com'))), 0,
  'clearing removes the override');
select is((public.update_published_test(tests.t('e3'), '{"add_batch_ids":["00000000-0000-4000-b000-0000000000b2"]}') ->> 'assignments_added')::int, 1,
  'TST-03: assignments can be added after publishing');

-- ------------------------------------------------------------ TST-07 preview
select is((select array_agg(distinct k order by k) from jsonb_array_elements(public.preview_test(tests.t('e3')) -> 'items') i, jsonb_object_keys(i) k),
  array['id', 'marks', 'media', 'negative_marks', 'options', 'section_id', 'stem', 'stem_ta', 'type'],
  'TST-07: preview items carry only what a student sees');
select is((select array_agg(distinct k order by k) from jsonb_array_elements(public.preview_test(tests.t('e3')) -> 'items') i,
             jsonb_array_elements(i -> 'options') o, jsonb_object_keys(o) k),
  array['id', 'text', 'text_ta'], 'TST-07: options carry no correct flag');
select ok(public.preview_test(tests.t('e3'))::text not like '%CANARY%', 'TST-07: no explanation text in the preview');

-- ------------------------------------------------------------ list, archive, duplicate, delete
select is((select jsonb_object_agg(r ->> 'title', r ->> 'phase') from jsonb_array_elements(public.list_tests() -> 'rows') r
            where r ->> 'title' in ('T-OPEN Live mock (extended)', 'T-UPCOMING Weekly mock 1', 'Empty')),
  '{"T-OPEN Live mock (extended)":"open","T-UPCOMING Weekly mock 1":"scheduled","Empty":"draft"}'::jsonb,
  'the list shows each test''s phase');
select is(tests.error_code(format($$ select public.set_test_archived(%L, true) $$, tests.t('e3'))), 'TEST_IS_OPEN',
  'an open test cannot be archived');
select public.set_test_archived(tests.t('e2'), true);
select is((select count(*)::int from jsonb_array_elements(public.list_tests() -> 'rows') r where r ->> 'id' = tests.t('e2')::text), 0,
  'archived tests leave the default list');
select public.set_test_archived(tests.t('e2'), false);
select is((select status::text from public.tests where id = tests.t('e2')), 'published', 'restoring returns a test to published');
insert into ids select 'copy', (public.duplicate_test(tests.t('e3')) ->> 'test_id')::uuid;
select is((select status || '/' || (select count(*) from public.test_items where test_id = t.id) || '/'
                  || (select count(*) from public.test_assignments where test_id = t.id) || '/' || (opens_at is null)::text
             from public.tests t where id = (select v from ids where k = 'copy')),
  'draft/4/0/true', 'duplicate: a new draft with the same paper and no window or assignments');
select public.delete_test((select v from ids where k = 'empty'));
select is((select count(*)::int from public.tests where id = (select v from ids where k = 'empty')), 0, 'a draft can be deleted');

select * from finish();
rollback;
