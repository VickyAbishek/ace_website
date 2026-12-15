-- Phase 1 access rules per role (TEST-PLAN §3 matrix; AUTH-06, AUTH-07, AUTH-13, ADM-04, ADM-08, ADM-11, ADM-14).
-- Uses the seeded fixtures (seed.sql) and helpers (seeds/test_helpers.sql).
begin;
create extension if not exists pgtap with schema extensions;
select plan(45);

-- ------------------------------------------------------------ function exposure (fails when a new one appears)
select results_eq(
  $$ select p.proname::text collate "default" from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'EXECUTE') order by 1 $$,
  $$ values ('ping'::text) $$,
  'AUTH-13: anon can execute ping and nothing else in public');

select results_eq(
  $$ select p.proname::text collate "default" from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'EXECUTE') order by 1 $$,
  $$ values ('admin_anonymise'::text), ('admin_approve'), ('admin_reject'), ('admin_set_role'), ('admin_set_status'),
            ('admin_upsert_people'), ('clear_person_override'), ('correct_item_key'), ('create_question'), ('create_test'),
            ('delete_test'), ('duplicate_question'), ('duplicate_test'), ('find_students'), ('get_evaluation'), ('get_question_for_edit'), ('get_test'),
            ('import_questions'), ('list_results'), ('list_tests'), ('marking_presets'), ('my_status'), ('pick_questions'), ('ping'),
            ('preview_test'), ('publish_test'), ('release_results'), ('reopen_attempt'), ('report_batch'), ('report_items'),
            ('report_person'), ('report_test'), ('save_test_draft'),
            ('search_assignable_students'), ('search_questions'), ('set_item_status'),
            ('set_person_override'), ('set_question_archived'), ('set_test_archived'), ('set_test_assignments'),
            ('staff_dashboard'), ('start_evaluation'), ('student_dashboard'), ('student_get_paper'), ('student_get_result'), ('student_log_events'),
            ('student_resume_attempt'), ('student_save_answers'), ('student_start_or_resume'), ('student_submit'),
            ('student_test_overview'), ('test_assignees'), ('test_live_status'), ('test_publish_checklist'), ('unrelease_results'),
            ('update_my_profile'), ('update_published_test'), ('update_question') $$,
  'authenticated can execute exactly the reviewed public RPCs (add new ones here deliberately)');

select results_eq(
  $$ select p.proname::text collate "default" from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'private' and has_function_privilege('authenticated', p.oid, 'EXECUTE') order by 1 $$,
  $$ values ('can_read_test'::text), ('can_view_media'), ('is_admin'), ('is_staff'), ('me'), ('my_batch_ids'), ('my_role'),
            ('shares_batch'), ('teaches_test') $$,
  'authenticated can execute only the policy helpers in private');

select is_empty(
  $$ select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname in ('public', 'private') and c.relkind in ('r', 'p') and not c.relrowsecurity $$,
  'SEC-20: every table in public and private has RLS on');

select is_empty(
  $$ select tablename::text from pg_policies
      where schemaname = 'public' and (qual = 'true' or with_check = 'true') $$,
  'SEC-20: no policy is USING (true) or WITH CHECK (true)');

-- ------------------------------------------------------------ anon
select tests.authenticate_as_anon();
select throws_ok($$ select count(*) from public.people $$, '42501', null, 'anon cannot read people');
select throws_ok($$ select public.my_status() $$, '42501', null, 'anon cannot call my_status');
select ok((public.ping() ->> 'ok')::boolean, 'anon can call ping');

-- ------------------------------------------------------------ pending (AUTH-07)
select tests.authenticate_as('pending.p1@example.com');
select is((select count(*)::int from public.people), 1, 'AUTH-07: pending reads exactly one people row');
select is((select email::text from public.people), 'pending.p1@example.com', 'AUTH-07: and it is their own');
select is((select count(*)::int from public.batches), 0, 'pending reads no batches');
select is(public.my_status() ->> 'status', 'pending', 'my_status reports pending');
select is(tests.error_code($$ select public.update_my_profile('X', null, 'en') $$), 'NOT_ACTIVE', 'pending cannot edit a profile yet');

-- ------------------------------------------------------------ disabled (AUTH-06)
select tests.authenticate_as('disabled.d1@example.com');
select is((select count(*)::int from public.people), 0, 'AUTH-06: disabled reads no people (not even self)');
select is((select count(*)::int from public.batches) + (select count(*)::int from public.batch_members)
        + (select count(*)::int from public.exam_categories) + (select count(*)::int from public.subjects)
        + (select count(*)::int from public.topics) + (select count(*)::int from public.audit_log), 0,
  'AUTH-06: disabled reads zero rows from every table');
select is(tests.error_code($$ select public.update_my_profile('X', null, 'en') $$), 'NOT_ACTIVE', 'AUTH-06: update_my_profile → NOT_ACTIVE');
select is(tests.error_code(format($$ select public.admin_set_role(%L, 'admin') $$, tests.person_id('disabled.d1@example.com'))),
  'NOT_ACTIVE', 'AUTH-06: admin RPC → NOT_ACTIVE');
select is(public.my_status() ->> 'status_reason', 'Course finished. Call the office to rejoin.', 'disabled can read their own reason via my_status');

-- ------------------------------------------------------------ student
select tests.authenticate_as('student.s1@example.com');
select is((select count(*)::int from public.people), 1, 'student reads only their own people row');
select is((select count(*)::int from public.batches) + (select count(*)::int from public.batch_members)
        + (select count(*)::int from public.exam_categories) + (select count(*)::int from public.subjects)
        + (select count(*)::int from public.audit_log), 0, 'student reads no taxonomy, batches or audit rows');
select throws_ok(format($$ update public.people set role = 'admin' where id = %L $$, tests.person_id('student.s1@example.com')),
  '42501', null, 'ADM-04: student cannot UPDATE their own role');
select throws_ok($$ insert into public.subjects (name) values ('Hacking') $$, '42501', null, 'student cannot create a subject');
select is(tests.error_code(format($$ select public.admin_approve(%L, 'student') $$, tests.person_id('pending.p1@example.com'))),
  'FORBIDDEN', 'ADM-03: student calling admin_approve → FORBIDDEN');
select lives_ok($$ select public.update_my_profile('Selvi S', '+91 98765 43210', 'ta') $$, 'student can update their own profile');
select is((select preferred_language from public.people), 'ta', 'and the change is saved');

-- ------------------------------------------------------------ teacher (ADM-08)
select tests.authenticate_as('teacher.t1@example.com');
select results_eq($$ select email::text from public.people order by 1 $$,
  $$ values ('disabled.d1@example.com'::text), ('student.s1@example.com'), ('student.s2@example.com'), ('teacher.t1@example.com') $$,
  'ADM-08: teacher t1 reads only people who share batch B1');
select is((select count(*)::int from public.batch_members), 4, 'teacher reads members of their own batch only');
select is((select count(*)::int from public.exam_categories), 14, 'teacher reads exam categories');
select is((select count(*)::int from public.batches), 2, 'teacher reads batches');
select is((select count(*)::int from public.audit_log), 0, 'teacher reads no audit rows');
select throws_ok(format($$ update public.people set role = 'admin' where id = %L $$, tests.person_id('teacher.t1@example.com')),
  '42501', null, 'ADM-04: teacher cannot UPDATE their own role');
select throws_ok($$ insert into public.exam_categories (name, vertical) values ('Fake exam', 4) $$, '42501', null,
  'ADM-14: teacher cannot create a category');
select is(tests.error_code(format($$ select public.admin_set_role(%L, 'admin') $$, tests.person_id('teacher.t1@example.com'))),
  'FORBIDDEN', 'ADM-03: teacher calling admin_set_role → FORBIDDEN');
select is(tests.error_code($$ select public.admin_upsert_people('[{"email":"x@example.com","full_name":"X"}]', true) $$),
  'FORBIDDEN', 'ADM-03: teacher calling admin_upsert_people → FORBIDDEN');

-- ------------------------------------------------------------ admin
select tests.authenticate_as('admin.a@example.com');
select is((select count(*)::int from public.people), 11, 'admin reads every person');
select throws_ok(format($$ update public.people set role = 'teacher' where id = %L $$, tests.person_id('student.s2@example.com')),
  '42501', null, 'ADM-04: even an admin cannot UPDATE people directly (RPC only)');
select throws_ok($$ update public.audit_log set action = 'X' $$, '42501', null, 'ADM-11: admin cannot update audit_log');
select throws_ok($$ delete from public.audit_log $$, '42501', null, 'ADM-11: admin cannot delete audit_log');
select throws_ok($$ insert into public.exam_categories (name, vertical) values ('tnpsc group 4', 4) $$, '23505', null,
  'ADM-14: duplicate category names are rejected, ignoring case');

-- ADM-14 + ADM-10: admin edits taxonomy directly; each change writes exactly one audit row with the actor.
select lives_ok($$ insert into public.subjects (name) values ('Reasoning') $$, 'admin can create a subject');
select is((select count(*)::int from public.audit_log
            where action = 'SUBJECTS_CREATED' and actor_id = tests.person_id('admin.a@example.com')),
  1, 'ADM-10: one audit row for the new subject, with the admin as actor');
select lives_ok($$ update public.exam_categories set archived_at = now() where name = 'TNPSC Group 4' $$,
  'ADM-14: admin can archive a category that is in use');
select is((select count(*)::int from public.batches b join public.exam_categories c on c.id = b.category_id
            where c.name = 'TNPSC Group 4'), 1, 'ADM-14: the batch still links to the archived category');
select is((select count(*)::int from public.exam_categories where archived_at is null and name = 'TNPSC Group 4'), 0,
  'ADM-14: pickers (archived_at is null) no longer offer it');

-- ------------------------------------------------------------ the audit log is append-only for everyone
reset role;
select throws_ok($$ delete from public.audit_log $$, 'P0001', 'AUDIT_APPEND_ONLY', 'ADM-11: even the owner cannot delete audit rows');

select * from finish();
rollback;
