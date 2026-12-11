-- Regression: citext comparisons under search_path = '' were case-sensitive (migration citext_case_fixes).
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into public.people (email, full_name, role, status) values ('  Ravi.Kumar@Example.COM ', 'Ravi Kumar', 'student', 'active');
select is((select email::text from public.people where full_name = 'Ravi Kumar'), 'ravi.kumar@example.com',
  'emails are stored in lower case, however they are typed (runbook SQL included)');

select tests.create_auth_user('Ravi.Kumar@example.com', 'Ravi');
select is((select auth_user_id is not null from public.people where full_name = 'Ravi Kumar'), true,
  'a mixed-case sign-in links to the pre-registered row');

select tests.authenticate_as('admin.a@example.com');
select is((public.admin_upsert_people(jsonb_build_array(jsonb_build_object(
  'email', 'case.test@example.com', 'full_name', 'Case Test', 'role', 'student', 'batches', jsonb_build_array('b1 tnpsc group 4 MORNING'))), true)
  -> 'rows' -> 0 ->> 'action'), 'create', 'CSV batch names match whatever their case');
select is((public.admin_upsert_people(jsonb_build_array(jsonb_build_object(
  'email', 'RAVI.KUMAR@EXAMPLE.COM', 'full_name', 'Ravi Kumar', 'role', 'student')), true) -> 'rows' -> 0 ->> 'action'), 'unchanged',
  'CSV email matches an existing person whatever its case');
select tests.authenticate_as('teacher.t1@example.com');
select is((public.import_questions(jsonb_build_array(jsonb_build_object('type', 'single', 'subject', 'MATHS', 'topic', 'percentages',
  'categories', jsonb_build_array('tnpsc group 4'), 'stem', 'Case', 'correct', 'A',
  'options', jsonb_build_array(jsonb_build_object('text', 'a'), jsonb_build_object('text', 'b')))), true) -> 'rows' -> 0 ->> 'status'),
  'ready', 'question import matches subject, topic and category names whatever their case');

select * from finish();
rollback;
