-- Phase 2 question bank per role (TEST-PLAN QB-01..08, QB-11, QB-13..16).
-- Seed: t1 owns "What is 20% of 150?" (single, full Tamil) and the numeric "A can finish…"; t2 owns the vowels question.
begin;
create extension if not exists pgtap with schema extensions;
select plan(63);

create function tests.qid(p_stem_prefix text) returns uuid language sql security definer set search_path = '' as $$
  select q.id from public.questions q join public.question_versions v on v.id = q.current_version_id
   where v.stem like p_stem_prefix || '%' order by q.number limit 1;
$$;
create function tests.version_count(p_q uuid) returns int language sql security definer set search_path = '' as $$
  select count(*)::int from public.question_versions where question_id = p_q;
$$;
create function tests.key_of(p_q uuid) returns private.question_keys language sql security definer set search_path = '' as $$
  select k.* from private.question_keys k join public.questions q on q.current_version_id = k.version_id where q.id = p_q;
$$;
-- A valid single-correct payload on Maths.
create function tests.single(p_stem text, p_correct int default 2) returns jsonb language sql as $$
  select jsonb_build_object('type', 'single', 'subject_id', '00000000-0000-4000-c000-0000000000c1', 'stem', p_stem,
    'options', (select jsonb_agg(jsonb_build_object('text', 'opt ' || i, 'correct', i = p_correct)) from generate_series(1, 4) i));
$$;
grant execute on all functions in schema tests to authenticated;

-- ------------------------------------------------------------ structure
select has_table('private', 'question_keys', 'keys live in private');
select ok(not has_table_privilege('authenticated', 'private.question_keys', 'SELECT'), 'authenticated has no grant on keys');
select ok(not has_table_privilege('anon', 'public.questions', 'SELECT'), 'anon has no grant on questions');
select ok(not has_table_privilege('authenticated', 'public.question_versions', 'INSERT')
       and not has_table_privilege('authenticated', 'public.questions', 'UPDATE'),
  'no direct writes: questions change only through RPCs');
select is((select file_size_limit::int from storage.buckets where id = 'question-media'), 1048576, 'QB-11: media bucket caps files at 1 MB');
select is((select allowed_mime_types from storage.buckets where id = 'question-media'),
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif'], 'QB-11: media bucket accepts images only');
select ok(not (select public from storage.buckets where id = 'question-media'), 'media bucket is private');

-- ------------------------------------------------------------ students, pending, disabled, anon (QB-07)
select tests.authenticate_as('student.s1@example.com');
select is((select count(*)::int from public.questions) + (select count(*)::int from public.question_versions)
        + (select count(*)::int from public.question_categories) + (select count(*)::int from public.import_jobs), 0,
  'QB-07: a student reads no questions, versions, categories or import jobs');
select throws_ok($$ select * from private.question_keys $$, '42501', null, 'QB-07: a student cannot touch keys');
select is(tests.error_code(format($$ select public.get_question_for_edit(%L) $$, tests.qid('What is 20%'))), 'FORBIDDEN',
  'QB-07: a student cannot open a question with its key');
select is(tests.error_code($$ select public.search_questions('{}') $$), 'FORBIDDEN', 'QB-07: a student cannot search the bank');
select is(tests.error_code(format($$ select public.create_question(%L) $$, tests.single('student q'))), 'FORBIDDEN',
  'a student cannot create questions');
select is(tests.error_code($$ select public.import_questions('[{}]', true) $$), 'FORBIDDEN', 'a student cannot import');
select is((select count(*)::int from storage.objects where bucket_id = 'question-media'), 0, 'a student sees no media objects');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner) values ('question-media', '11111111-1111-4111-8111-111111111111.png', auth.uid()) $$,
  '42501', null, 'QB-11: a student cannot upload media');

select tests.authenticate_as('pending.p1@example.com');
select is((select count(*)::int from public.questions), 0, 'pending reads no questions');
select is(tests.error_code($$ select public.search_questions('{}') $$), 'NOT_ACTIVE', 'pending cannot search');

select tests.authenticate_as('disabled.d1@example.com');
select is(tests.error_code(format($$ select public.create_question(%L) $$, tests.single('x'))), 'NOT_ACTIVE', 'disabled cannot create');

select tests.authenticate_as_anon();
select throws_ok($$ select count(*) from public.questions $$, '42501', null, 'anon cannot read questions');
select throws_ok($$ select public.search_questions('{}') $$, '42501', null, 'anon cannot call question RPCs');

-- ------------------------------------------------------------ create and key rules (QB-01, QB-02)
select tests.authenticate_as('teacher.t1@example.com');
select is((select count(*)::int from public.questions), 23, 'a teacher reads the whole bank');
select ok((public.create_question(tests.single('QB-01 fresh question')) ->> 'version_no') = '1', 'QB-01: create returns version 1');
select is(tests.version_count(tests.qid('QB-01 fresh')), 1, 'QB-01: one version written');
select is(cardinality((tests.key_of(tests.qid('QB-01 fresh'))).correct_option_ids), 1, 'QB-01: the key holds one option id');
select ok((tests.key_of(tests.qid('QB-01 fresh'))).correct_option_ids[1] = (
  select v.options -> 1 ->> 'id' from public.question_versions v join public.questions q on q.current_version_id = v.id
   where q.id = tests.qid('QB-01 fresh')), 'QB-01: the key points at the ticked option (second)');
select ok((select count(distinct o ->> 'id') = 4 and bool_and(o ->> 'id' ~ '^[A-Za-z0-9]{8}$')
             from public.question_versions v, jsonb_array_elements(v.options) o where v.question_id = tests.qid('QB-01 fresh')),
  'option ids are random 8-character tokens, not letters');

select is(tests.error_code(format($$ select public.create_question(%L) $$, tests.single('two keys') ||
  jsonb_build_object('options', jsonb_build_array(jsonb_build_object('text', 'a', 'correct', true), jsonb_build_object('text', 'b', 'correct', true))))),
  'KEY_SINGLE_NEEDS_ONE', 'QB-02: single needs exactly one correct');
select is(tests.error_code(format($$ select public.create_question(%L) $$, tests.single('no key', 0))),
  'KEY_SINGLE_NEEDS_ONE', 'QB-02: single with no correct is refused');
select is(tests.error_code(format($$ select public.create_question(%L) $$, tests.single('m', 0) || '{"type":"multiple"}')),
  'KEY_MULTIPLE_NEEDS_ONE', 'QB-02: multiple needs at least one correct');
select is(tests.error_code(format($$ select public.create_question(%L) $$, tests.single('one option') ||
  jsonb_build_object('options', jsonb_build_array(jsonb_build_object('text', 'a', 'correct', true))))),
  'OPTIONS_COUNT', 'QB-02: fewer than 2 options is refused');
select is(tests.error_code(format($$ select public.create_question(%L) $$, tests.single('seven') ||
  jsonb_build_object('options', (select jsonb_agg(jsonb_build_object('text', i::text, 'correct', i = 1)) from generate_series(1, 7) i)))),
  'OPTIONS_COUNT', 'QB-02: more than 6 options is refused');
select is(tests.error_code(format($$ select public.create_question(%L) $$, jsonb_build_object(
  'type', 'numeric', 'subject_id', '00000000-0000-4000-c000-0000000000c1', 'stem', 'n', 'numeric_min', 5, 'numeric_max', 1))),
  'KEY_NUMERIC_RANGE', 'QB-02: numeric needs min ≤ max');
select is(tests.error_code(format($$ select public.create_question(%L) $$, jsonb_build_object(
  'type', 'numeric', 'subject_id', '00000000-0000-4000-c000-0000000000c1', 'stem', 'n', 'numeric_min', '0,5'))),
  'NUMERIC_USE_DOT', 'a decimal comma asks for a dot');
select is(tests.error_code(format($$ select public.create_question(%L) $$, tests.single('   ') )), 'STEM_REQUIRED', 'QB-15: English stem is required');
select is(tests.error_code(format($$ select public.create_question(%L) $$, tests.single('bad topic') ||
  '{"topic_id":"00000000-0000-4000-c000-0000000000c2"}')), 'UNKNOWN_TOPIC', 'a topic must belong to the subject');
select is(tests.error_code(format($$ select public.create_question(%L) $$, tests.single('bad media') ||
  '{"media":["../answer-b.png"]}')), 'INVALID_MEDIA', 'media names must be random UUIDs');
select is((select count(*)::int from public.questions), 24, 'QB-01: refused creates leave no rows behind');

-- ------------------------------------------------------------ versioning (QB-03, QB-04, QB-05)
select ok(not (public.update_question(tests.qid('QB-01 fresh'), tests.single('QB-01 fresh question, edited', 3)) ->> 'new_version')::boolean,
  'QB-05: editing an unused question does not make a new version');
select is(tests.version_count(tests.qid('QB-01 fresh')), 1, 'QB-05: still one version');
select is((select stem from public.question_versions where question_id = tests.qid('QB-01 fresh')), 'QB-01 fresh question, edited',
  'QB-05: the draft was replaced');

reset role;
create or replace function private.version_in_use(p_version_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$ select true $$;   -- stands in for Phase 3 test_items
select tests.authenticate_as('teacher.t1@example.com');
select is((public.update_question(tests.qid('QB-01 fresh'), tests.single('QB-01 fresh question, v2')) ->> 'version_no')::int, 2,
  'QB-04: editing a used question writes version 2');
select is(tests.version_count(tests.qid('QB-01 fresh')), 2, 'QB-04: version 1 is kept');
select is((select stem from public.question_versions where question_id = tests.qid('QB-01 fresh') and version_no = 1),
  'QB-01 fresh question, edited', 'QB-04: version 1 is unchanged');
select is(tests.error_code(format($$ select public.update_question(%L, %L) $$, tests.qid('QB-01 fresh'),
  tests.single('QB-01 fresh question, v2', 0) || '{"type":"multiple","options":[{"text":"a","correct":true},{"text":"b"}]}')),
  'TYPE_LOCKED', 'the type of a used question is locked');

reset role;
select is(tests.error_code(format($$ update public.question_versions set stem = 'hack' where question_id = %L $$, tests.qid('QB-01 fresh'))),
  'VERSION_IMMUTABLE', 'QB-03: even a superuser cannot update a version');
select is(tests.error_code(format($$ delete from public.question_versions where question_id = %L $$, tests.qid('QB-01 fresh'))),
  'VERSION_IMMUTABLE', 'QB-03: or delete one');
set constraints all immediate;
select is(tests.error_code($$ truncate public.question_versions cascade $$), 'VERSION_IMMUTABLE', 'QB-03: or truncate them');
select throws_ok(format($$ delete from public.questions where id = %L $$, tests.qid('QB-01 fresh')), '23503', null,
  'QB-16: a question with versions cannot be deleted (FK restrict; archive instead)');
create or replace function private.version_in_use(p_version_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$ select false $$;

-- ------------------------------------------------------------ ownership, duplicate, archive (QB-06, QB-08)
select tests.authenticate_as('teacher.t2@example.com');
select is(tests.error_code(format($$ select public.update_question(%L, %L) $$, tests.qid('What is 20%'), tests.single('stolen'))),
  'FORBIDDEN', 'QB-06: t2 cannot edit t1''s question');
select is(tests.error_code(format($$ select public.set_question_archived(%L, true) $$, tests.qid('What is 20%'))),
  'FORBIDDEN', 'QB-06: or archive it');
select ok((public.get_question_for_edit(tests.qid('What is 20%')) -> 'can_edit')::boolean is false, 'the editor shows t2 a read-only view');
select ok(public.duplicate_question(tests.qid('What is 20%')) ? 'question_id', 'QB-06: t2 duplicates it');
select is((select count(*)::int from public.questions q where owner_id = tests.person_id('teacher.t2@example.com')), 2,
  'QB-06: the copy belongs to t2');
select is((select stem_ta from public.question_versions v join public.questions q on q.current_version_id = v.id
            where q.owner_id = tests.person_id('teacher.t2@example.com') and v.stem = 'What is 20% of 150?'),
  '150 இல் 20% என்ன?', 'the copy keeps the Tamil text');

select tests.authenticate_as('teacher.t1@example.com');
select ok((public.set_question_archived(tests.qid('A can finish'), true) ->> 'changed')::boolean, 'QB-08: the owner archives');
select is((public.search_questions('{"q":"can finish"}') ->> 'total')::int, 0, 'QB-08: archived questions leave the bank');
select is((public.search_questions('{"q":"can finish","archived":true}') ->> 'total')::int, 1, 'QB-08: and show under Archived');

-- ------------------------------------------------------------ search and filters (QB-13, QB-14, QB-15)
select is((public.search_questions('{"q":"20% OF"}') ->> 'total')::int, 2, 'QB-13: search is a case-insensitive substring');
select is((public.search_questions('{"q":"உயிர்"}') ->> 'total')::int, 2, 'QB-13: Tamil search works (the vowels question and the Phase 5 bilingual fixture)');
select is((public.search_questions(jsonb_build_object('category_id', (select id from public.exam_categories where name = 'TNPSC Group 2'))) ->> 'total')::int,
  1, 'QB-14: filter by one of several categories');
select is((public.search_questions(jsonb_build_object('type', 'single', 'owner', 'me')) ->> 'total')::int, 21,
  'QB-13: filters combine with AND');
select is((public.search_questions('{"q":"What is 20%","owner":"me"}') -> 'rows' -> 0 ->> 'tamil'), 'full', 'QB-15: full Tamil is flagged full');
select is((public.search_questions('{"q":"QB-01"}') -> 'rows' -> 0 ->> 'tamil'), 'none', 'QB-15: no Tamil is flagged none');

select * from finish();
rollback;
