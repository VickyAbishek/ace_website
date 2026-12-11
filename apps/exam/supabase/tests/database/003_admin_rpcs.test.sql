-- Admin RPCs (PLAN §7; TEST-PLAN ADM-01, 02, 05, 06, 07, 09, 10, 13, 15, 16).
begin;
create extension if not exists pgtap with schema extensions;
select plan(43);

-- ADM-15: no public function takes the acting user as a parameter; identity always comes from auth.uid().
select is_empty(
  $$ select p.proname::text || '(' || a.arg || ')'
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       cross join lateral unnest(coalesce(p.proargnames, '{}')) a(arg)
      where n.nspname = 'public'
        and a.arg ~* '^(p_)?(admin|actor|acting|caller|current|requesting|auth)(_user)?_id$|^(p_)?user_id$' $$,
  'ADM-15: no public function has an acting-user parameter');

create temp table ids as select
  tests.person_id('admin.a@example.com') a, tests.person_id('admin.b@example.com') b,
  tests.person_id('pending.p1@example.com') p1, tests.person_id('student.s1@example.com') s1,
  tests.person_id('student.s2@example.com') s2, tests.person_id('student.s3@example.com') s3,
  tests.person_id('teacher.t1@example.com') t1,
  '00000000-0000-4000-b000-0000000000b1'::uuid b1, '00000000-0000-4000-b000-0000000000b2'::uuid b2;
grant select on ids to authenticated;

select tests.authenticate_as('admin.a@example.com');

-- ADM-16: reject with a reason → the person sees it; approving later clears it.
select lives_ok($$ select public.admin_reject((select p1 from ids), 'Not an ACE student. Call the office.') $$, 'ADM-16: admin rejects a pending person');
select tests.authenticate_as('pending.p1@example.com');
select is(public.my_status() ->> 'status', 'disabled', 'ADM-16: the rejected person is disabled');
select is(public.my_status() ->> 'status_reason', 'Not an ACE student. Call the office.', 'ADM-16: and sees the reason');
select tests.authenticate_as('admin.a@example.com');
select is(tests.error_code($$ select public.admin_reject((select s1 from ids), 'x') $$), 'INVALID_STATE', 'only pending people can be rejected');
select is(tests.error_code($$ select public.admin_reject((select s1 from ids), '  ') $$), 'INVALID_STATE', 'reject checks state first');

-- ADM-01: approve with a role and batches → active, members added, one audit row.
select lives_ok($$ select public.admin_approve((select p1 from ids), 'student', array[(select b1 from ids)]) $$, 'ADM-01: admin approves');
select results_eq($$ select status::text, role::text, status_reason from public.people where id = (select p1 from ids) $$,
  $$ values ('active'::text, 'student'::text, null::text) $$, 'ADM-01/16: active student, reason cleared');
select ok(exists (select 1 from public.batch_members where person_id = (select p1 from ids) and batch_id = (select b1 from ids)),
  'ADM-01: added to batch B1');
select is((select count(*)::int from public.audit_log where entity_id = (select p1 from ids) and action = 'PERSON_APPROVED'), 1,
  'ADM-10: exactly one PERSON_APPROVED row');
select is((select count(*)::int from public.audit_log where action = 'BATCH_MEMBER_ADDED' and details ->> 'person_id' = (select p1 from ids)::text), 0,
  'ADM-10: no extra member rows for the same action');
select is(tests.error_code($$ select public.admin_approve((select p1 from ids), 'student') $$), 'INVALID_STATE', 'approving an active person is refused');
select is(tests.error_code($$ select public.admin_approve(gen_random_uuid(), 'student') $$), 'NOT_FOUND', 'unknown person → NOT_FOUND');

-- ADM-02: role and status changes, with self and last-admin guards.
select is(tests.error_code($$ select public.admin_set_role((select a from ids), 'teacher') $$), 'SELF_CHANGE', 'ADM-02: an admin cannot demote themselves');
select is(tests.error_code($$ select public.admin_set_status((select a from ids), 'disabled') $$), 'SELF_CHANGE', 'ADM-02: an admin cannot disable themselves');
select is(tests.error_code($$ select public.admin_set_status((select s1 from ids), 'pending') $$), 'INVALID_STATUS', 'status cannot be set back to pending');
select lives_ok($$ select public.admin_set_role((select b from ids), 'teacher') $$, 'ADM-02: demoting another admin works while one remains');
select is((select count(*)::int from public.audit_log where entity_id = (select b from ids) and action = 'PERSON_ROLE_CHANGED'), 1,
  'ADM-10: one PERSON_ROLE_CHANGED row');
select is((public.admin_set_role((select b from ids), 'teacher') ->> 'changed')::boolean, false, 'setting the same role is a no-op');
select is((select count(*)::int from public.audit_log where entity_id = (select b from ids) and action = 'PERSON_ROLE_CHANGED'), 1,
  'a no-op writes no audit row');
select lives_ok($$ select public.admin_set_status((select s1 from ids), 'disabled', 'Fees pending') $$, 'admin disables a student with a reason');
select results_eq($$ select status::text, status_reason from public.people where id = (select s1 from ids) $$,
  $$ values ('disabled'::text, 'Fees pending'::text) $$, 'status and reason saved');
select lives_ok($$ select public.admin_set_status((select s1 from ids), 'active') $$, 'admin re-enables the student');
select is((select status_reason from public.people where id = (select s1 from ids)), null, 're-enabling clears the reason');
reset role;
update public.people set status = 'disabled' where id = (select b from ids);
update public.people set role = 'admin' where id = (select b from ids);
select is(tests.error_code($$ select private.assert_other_active_admin((select a from ids)) $$), 'LAST_ADMIN',
  'ADM-02: the last active admin is protected (guard used by every demote/disable path)');
select tests.authenticate_as('admin.a@example.com');

-- ADM-05: dry run reports each kind of row error.
create temp table report as select public.admin_upsert_people($$[
  {"email":"good.one@example.com","full_name":"Good One","roll_no":"R100","batches":["B1 TNPSC Group 4 Morning"]},
  {"email":"not-an-email","full_name":"Bad Email"},
  {"email":"Good.One@example.com","full_name":"Duplicate"},
  {"email":"unknown.batch@example.com","full_name":"Unknown Batch","batches":["No Such Batch"]},
  {"email":"bad.role@example.com","full_name":"Bad Role","role":"admin"},
  {"email":"taken.roll@example.com","full_name":"Taken Roll","roll_no":"R002"}
]$$::jsonb, true) r;
select is((select r -> 'rows' -> 0 ->> 'action' from report), 'create', 'ADM-05: a valid new row plans a create');
select is((select r -> 'rows' -> 1 -> 'errors' ->> 0 from report), 'EMAIL_INVALID', 'ADM-05: bad email');
select is((select r -> 'rows' -> 2 -> 'errors' ->> 0 from report), 'EMAIL_DUPLICATE_IN_FILE', 'ADM-05: duplicate in the file (any case)');
select is((select r -> 'rows' -> 3 -> 'errors' ->> 0 from report), 'BATCH_UNKNOWN:No Such Batch', 'ADM-05: unknown batch');
select is((select r -> 'rows' -> 4 -> 'errors' ->> 0 from report), 'ROLE_INVALID', 'ADM-05: invalid role (admins are never made by CSV)');
select is((select r -> 'rows' -> 5 -> 'errors' ->> 0 from report), 'ROLL_NO_TAKEN', 'ADM-05: roll number taken');

-- ADM-06: one bad row → nothing written; a clean file commits; rerunning changes nothing.
select is((public.admin_upsert_people((select r from report) -> 'rows', false) ->> 'committed')::boolean, false,
  'ADM-06: a commit with errors is refused');
select is((select count(*)::int from public.people where email = 'good.one@example.com'), 0, 'ADM-06: and nothing was written');

create temp table good(rows jsonb);
insert into good values ($$[
  {"email":"good.one@example.com","full_name":"Good One","roll_no":"R100","batches":["B1 TNPSC Group 4 Morning"]},
  {"email":"STUDENT.S2@example.com","full_name":"Senthil Kumar","roll_no":"R200","phone":"9876543210","batches":["B2 SSC CGL Evening"]}
]$$);
grant select on good to authenticated;
select is(public.admin_upsert_people((select rows from good), false) -> 'summary',
  '{"create":1,"update":1,"unchanged":0,"total":2,"errors":0}'::jsonb, 'ADM-06: a clean file commits');
select is((select count(*)::int from public.audit_log where action = 'PEOPLE_UPSERTED'), 1, 'ADM-10: one audit row for the whole upsert');
select is(public.admin_upsert_people((select rows from good), false) -> 'summary',
  '{"create":0,"update":0,"unchanged":2,"total":2,"errors":0}'::jsonb, 'ADM-06: rerunning the same file changes nothing');
select is((select count(*)::int from public.audit_log where action = 'PEOPLE_UPSERTED'), 1, 'ADM-06: and writes no audit row');

-- ADM-07: an existing email gets name, roll number, phone and batches, never a new Google link.
reset role;
select results_eq(
  $$ select full_name, roll_no, (auth_user_id = (select id from auth.users where email = 'student.s2@example.com'))
       from public.people where id = (select s2 from ids) $$,
  $$ values ('Senthil Kumar'::text, 'R200'::text, true) $$, 'ADM-07: updated fields, same auth link');
select is((select count(*)::int from public.batch_members where person_id = (select s2 from ids)), 2,
  'ADM-07: batch added, existing batch kept');

-- ADM-09: an archived batch cannot be picked, but its members stay.
update public.batches set archived_at = now() where id = (select b2 from ids);
select tests.create_auth_user('new.p@example.com', 'New P');
select tests.authenticate_as('admin.a@example.com');
select is(tests.error_code($$ select public.admin_approve(tests.person_id('new.p@example.com'), 'student', array[(select b2 from ids)]) $$),
  'UNKNOWN_BATCH', 'ADM-09: an archived batch cannot be picked when approving');
select is((select count(*)::int from public.batch_members where batch_id = (select b2 from ids)), 3, 'ADM-09: archived batch keeps its members');

-- ADM-13: anonymise scrubs personal data and the Google identity, keeps the row.
select lives_ok($$ select public.admin_anonymise((select s3 from ids)) $$, 'ADM-13: admin anonymises a student');
select results_eq(
  $$ select full_name, email::text like 'removed-%@anonymised.invalid', phone is null and roll_no is null and auth_user_id is null, status::text
       from public.people where id = (select s3 from ids) $$,
  $$ values ('Removed user'::text, true, true, 'disabled'::text) $$, 'ADM-13: personal data removed, row kept');

select * from finish();
rollback;
