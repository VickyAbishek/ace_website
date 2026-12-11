-- Regression tests for the Phase 2 security review fixes (migration question_review_fixes).
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

create function tests.topic_row(p_topic text) returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('type', 'single', 'subject', 'Maths', 'topic', p_topic, 'stem', 'Topic test ' || p_topic,
    'correct', 'A', 'options', jsonb_build_array(jsonb_build_object('text', 'a'), jsonb_build_object('text', 'b'))));
$$;
grant execute on all functions in schema tests to authenticated;

-- An existing media object, to prove students cannot read media even when it exists.
insert into storage.objects (bucket_id, name) values ('question-media', '22222222-2222-4222-8222-222222222222.png');
update public.topics set archived_at = now() where name = 'Time and work';

select tests.authenticate_as('student.s1@example.com');
select is((select count(*)::int from storage.objects where bucket_id = 'question-media'), 0, 'a student cannot see an existing media object');

select tests.authenticate_as('teacher.t1@example.com');
select is((public.search_questions('{"archived":"x"}') ->> 'total')::int, 15, 'a malformed archived filter is treated as false, not a raw error');
select public.get_question_for_edit((select id from public.questions where number = 1));
select public.get_question_for_edit((select id from public.questions where number = 3));
reset role;
select is((select count(*)::int from public.audit_log where action = 'QUESTION_KEY_VIEWED'
            and entity_id = (select id from public.questions where number = 1)), 0, 'an owner opening their own question is not audited');
select is((select count(*)::int from public.audit_log where action = 'QUESTION_KEY_VIEWED'
            and entity_id = (select id from public.questions where number = 3)), 1, 'opening another teacher''s question is audited');

select tests.authenticate_as('admin.a@example.com');
select is(public.import_questions(tests.topic_row(repeat('x', 81)), true, '{"create_missing_topics":true}') -> 'rows' -> 0 -> 'errors' ->> 0,
  'TOPIC_NAME_TOO_LONG', 'a topic name over 80 characters is a row error, not a failed commit');
select is(public.import_questions(tests.topic_row('time AND work'), true, '{"create_missing_topics":true}') -> 'rows' -> 0 -> 'errors' ->> 0,
  'UNKNOWN_TOPIC:time AND work', 'an archived topic is not revived by an import');
select is(public.import_questions(tests.topic_row('Ratios')
  || jsonb_set(tests.topic_row('ratios'), '{0,stem}', '"A different ratios question"'), false,
  '{"create_missing_topics":true}') -> 'summary' ->> 'ready', '2', 'two rows naming the same new topic both commit');
select is((select count(*)::int from public.topics where lower(name::text) = 'ratios'), 1, 'and create it once');

select * from finish();
rollback;
