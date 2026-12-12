-- Phase 2 question import (TEST-PLAN IMP-02, IMP-04, IMP-05, IMP-06, IMP-09 DB side; QB-14 categories column).
-- Rows arrive already parsed by the browser: legacy headers mapped, file defaults applied.
begin;
create extension if not exists pgtap with schema extensions;
select plan(33);

create function tests.row(p_stem text, p_correct text default 'B', p_extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('type', 'single', 'subject', 'Maths', 'categories', jsonb_build_array('TNPSC Group 4'),
    'stem', p_stem, 'correct', p_correct,
    'options', jsonb_build_array(jsonb_build_object('text', 'one'), jsonb_build_object('text', 'two'),
                                 jsonb_build_object('text', 'three'), jsonb_build_object('text', 'four'))) || p_extra;
$$;
create function tests.status_of(p_report jsonb, p_row int) returns text language sql as $$
  select p_report -> 'rows' -> (p_row - 1) ->> 'status';
$$;
create function tests.errors_of(p_report jsonb, p_row int) returns text language sql as $$
  select string_agg(e, ',') from jsonb_array_elements_text(p_report -> 'rows' -> (p_row - 1) -> 'errors') e;
$$;
create function tests.question_total() returns int language sql security definer set search_path = '' as $$
  select count(*)::int from public.questions;
$$;
grant execute on all functions in schema tests to authenticated;

-- ------------------------------------------------------------ roles
select tests.authenticate_as('student.s1@example.com');
select is(tests.error_code(format($$ select public.import_questions(%L, true) $$, jsonb_build_array(tests.row('x')))), 'FORBIDDEN',
  'a student cannot import');

select tests.authenticate_as('teacher.t1@example.com');
select is(tests.error_code($$ select public.import_questions('[]', true) $$), 'INVALID_INPUT', 'an empty file is refused');
select is(tests.error_code(format($$ select public.import_questions(%L, true) $$,
  (select jsonb_agg(tests.row('r' || i)) from generate_series(1, 2001) i))), 'INVALID_INPUT', 'IMP-03: more than 2,000 rows is refused');
select is(tests.error_code(format($$ select public.import_questions(%L, true, '{"create_missing_topics":true}') $$,
  jsonb_build_array(tests.row('x')))), 'FORBIDDEN', 'IMP-06: only an admin may create missing topics');

-- ------------------------------------------------------------ dry run and commit (IMP-04)
create temp table r on commit drop as
select public.import_questions(jsonb_build_array(
  tests.row('Import one'),
  tests.row('Import two, two answers', 'A;C'),
  tests.row('', 'B'),
  tests.row('Import four', 'E'),
  tests.row('Import five', 'B', '{"subject":"Astrology"}'),
  tests.row('Import six', 'B', '{"categories":["TNPSC Group 4","Moon Exam"]}'),
  tests.row('Import seven', 'B', '{"topic":"Calculus"}'),
  tests.row('Import eight', '11,5', '{"type":"numeric","options":[],"numeric_min":"11,5"}'),
  tests.row('Import nine', 'B', '{"type":"wizardry"}')
), true) as rep;
grant select on r to authenticated;

select is((select rep -> 'summary' ->> 'errors' from r)::int, 8, 'IMP-04: dry run counts the bad rows');
select is(tests.question_total(), 23, 'IMP-04: a dry run writes nothing');
select is(tests.status_of((select rep from r), 1), 'ready', 'a good row is ready');
select is(tests.errors_of((select rep from r), 2), 'KEY_SINGLE_NEEDS_ONE', 'IMP-02: A;C on a single-correct question');
select is(tests.errors_of((select rep from r), 3), 'STEM_REQUIRED', 'IMP-02: missing stem');
select is(tests.errors_of((select rep from r), 4), 'CORRECT_EMPTY_OPTION:E', 'IMP-02: correct refers to an empty option');
select is(tests.errors_of((select rep from r), 5), 'UNKNOWN_SUBJECT:Astrology', 'IMP-06: an unknown subject is an error');
select is(tests.errors_of((select rep from r), 6), 'UNKNOWN_CATEGORY:Moon Exam', 'QB-14: an unknown category name is an error');
select is(tests.errors_of((select rep from r), 7), 'UNKNOWN_TOPIC:Calculus', 'IMP-06: an unknown topic is an error (no silent creation)');
select is(tests.errors_of((select rep from r), 8), 'NUMERIC_USE_DOT:11,5', 'IMP-02: decimal comma → use a dot');
select is(tests.errors_of((select rep from r), 9), 'INVALID_TYPE:wizardry', 'IMP-02: unknown type');

select is((public.import_questions(jsonb_build_array(tests.row('All or nothing A'), tests.row('', 'B')), false) ->> 'committed')::boolean,
  false, 'IMP-04: a commit with any bad row is refused');
select is(tests.question_total(), 23, 'IMP-04: and writes nothing');

select is(tests.errors_of(public.import_questions(jsonb_build_array(tests.row('Two options only', 'A', jsonb_build_object(
  'options', jsonb_build_array(jsonb_build_object('text', 'only one'))))), true), 1), 'OPTIONS_COUNT',
  'IMP-02: fewer than 2 options');

-- ------------------------------------------------------------ legacy shapes and defaults (IMP-09)
create temp table ok_rep on commit drop as
select public.import_questions(jsonb_build_array(
  tests.row('Imported single', 'Option C', '{"stem_ta":"இறக்குமதி","tags":["PYQ 2023"],"difficulty":"2"}'),
  tests.row('Imported multiple', 'a, d', '{"type":"Multiple correct"}'),
  jsonb_build_object('type', 'nat', 'subject', 'maths', 'stem', 'Imported numeric', 'numeric_min', '2.5', 'numeric_max', '3'),
  tests.row('What is 20% of 150?', 'A', jsonb_build_object('options', jsonb_build_array(
    jsonb_build_object('text', '20'), jsonb_build_object('text', '30'), jsonb_build_object('text', '35'), jsonb_build_object('text', '45'))))
), false, '{"filename":"set4.xlsx"}') as rep;
grant select on ok_rep to authenticated;

select ok((select (rep ->> 'committed')::boolean from ok_rep), 'IMP-04: a clean file commits');
select is(tests.question_total(), 26, 'three new questions; the duplicate is skipped by default');
select is(tests.status_of((select rep from ok_rep), 4), 'duplicate', 'IMP-05: the same stem and options is a duplicate');
select is((select (rep -> 'rows' -> 3 ->> 'duplicate_of')::int from ok_rep), 1, 'IMP-05: the warning names Q-1');
select is((select (rep -> 'summary' ->> 'skipped')::int from ok_rep), 1, 'the summary counts it as skipped');
select is((select type::text from public.questions q join public.question_versions v on v.id = q.current_version_id where v.stem = 'Imported multiple'),
  'multiple', 'IMP-09: "Multiple correct" maps to multiple');
select throws_ok($$ select count(*) from private.question_keys $$, '42501', null, 'keys stay unreadable to the teacher after import');
reset role;
select is((select cardinality(k.correct_option_ids) from private.question_keys k
            join public.questions q on q.current_version_id = k.version_id
            join public.question_versions v on v.id = q.current_version_id where v.stem = 'Imported multiple'), 2,
  '"a, d" stores two option ids');
select is((select k.numeric_min::text || '-' || k.numeric_max::text from private.question_keys k
            join public.questions q on q.current_version_id = k.version_id
            join public.question_versions v on v.id = q.current_version_id where v.stem = 'Imported numeric'), '2.5-3',
  'the numeric range is stored');
select is((select rows_ok || '/' || rows_skipped || '/' || filename from public.import_jobs), '3/1/set4.xlsx',
  'IMP-04: import_jobs holds the summary');
select is((select count(*)::int from public.audit_log where action = 'QUESTIONS_IMPORTED'), 1, 'one audit row per import');

-- ------------------------------------------------------------ duplicates with other spacing; admin topic creation
select tests.authenticate_as('teacher.t2@example.com');
select is(tests.status_of(public.import_questions(jsonb_build_array(tests.row('  imported   SINGLE ', 'C')), true), 1), 'duplicate',
  'IMP-05: case and whitespace differences are still a duplicate');
select is((select count(*)::int from public.import_jobs), 0, 'a teacher sees only their own import jobs');

select tests.authenticate_as('admin.a@example.com');
select ok((public.import_questions(jsonb_build_array(tests.row('Calculus one', 'B', '{"topic":"Calculus"}')), false,
  '{"create_missing_topics":true}') ->> 'committed')::boolean, 'IMP-06: an admin may create missing topics');
select is((select count(*)::int from public.topics where name = 'Calculus'), 1, 'the topic now exists');

select * from finish();
rollback;
