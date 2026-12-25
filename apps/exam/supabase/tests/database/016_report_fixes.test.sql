-- SECURITY-REVIEW P1-P3: report_person lists no cancelled exams as missed and returns no email;
-- report_batch counts only this batch's current students and its own former students.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

create function tests.rp(p_batch uuid, p_archive boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid := gen_random_uuid();
begin
  insert into public.tests (id, title, owner_id, status, mode, duration_minutes, opens_at, closes_at, max_attempts,
                            marking_preset, default_marks, default_negative, answer_not_known_option, blank_penalty,
                            evaluation_mode, shuffle_questions, shuffle_options, solutions_visible)
  values (v, 'Report fixture', '00000000-0000-4000-a000-000000000011', 'draft', 'exam', 30, now() - interval '3 hours',
          now() - interval '1 hour', 1, 'none', 1, 0, false, 0, 'teacher', false, false, true);
  insert into public.test_assignments (test_id, batch_id) values (v, p_batch);
  if p_archive then
    update public.tests set status = 'archived' where id = v;   -- archived as a draft: cancelled before it ran
  else
    update public.tests set status = 'published', published_at = now() - interval '4 hours' where id = v;
  end if;
  return v;
end $$;

-- P1: an exam archived before it ever ran, for B1, whose window has passed.
select tests.rp('00000000-0000-4000-b000-0000000000b1', true) as cancelled \gset
-- P2: a disabled former B1 student whose only attempt is on a B2 test.
insert into public.people (id, email, full_name, role, status)
values ('00000000-0000-4000-a000-0000000000f9', 'former.f9@example.com', 'Former Student', 'student', 'disabled');
insert into public.batch_members (batch_id, person_id) values ('00000000-0000-4000-b000-0000000000b1', '00000000-0000-4000-a000-0000000000f9');
select tests.rp('00000000-0000-4000-b000-0000000000b2', false) as other \gset
insert into public.attempts (test_id, person_id, attempt_no, status, started_at, deadline_at, submitted_at, item_order)
values (:'other', '00000000-0000-4000-a000-0000000000f9', 1, 'submitted', now() - interval '2 hours',
        now() - interval '70 minutes', now() - interval '80 minutes', '{}');

select tests.authenticate_as('admin.a@example.com');
select ok(not exists (select 1 from jsonb_array_elements(public.report_person('00000000-0000-4000-a000-000000000021') -> 'tests') x
                       where x ->> 'test_id' = :'cancelled'),
          'P1: an exam cancelled before it ran is not listed as missed');
select ok(not (public.report_person('00000000-0000-4000-a000-000000000021') -> 'person') ? 'email',
          'P3: the student report carries no email');
select is((public.report_batch('00000000-0000-4000-b000-0000000000b1') -> 'batch' ->> 'students')::int,
          (select count(*)::int from public.batch_members bm join public.people p on p.id = bm.person_id
            where bm.batch_id = '00000000-0000-4000-b000-0000000000b1' and p.role = 'student' and p.status = 'active'),
          'P2: a disabled student with no attempt on this batch''s tests is not counted');
reset role;
-- ... but one with an attempt on a B1 test still is.
select tests.rp('00000000-0000-4000-b000-0000000000b1', false) as mine \gset
insert into public.attempts (test_id, person_id, attempt_no, status, started_at, deadline_at, submitted_at, item_order)
values (:'mine', '00000000-0000-4000-a000-0000000000f9', 1, 'submitted', now() - interval '2 hours',
        now() - interval '70 minutes', now() - interval '80 minutes', '{}');
select tests.authenticate_as('admin.a@example.com');
select is((public.report_batch('00000000-0000-4000-b000-0000000000b1') -> 'batch' ->> 'students')::int,
          (select count(*)::int + 1 from public.batch_members bm join public.people p on p.id = bm.person_id
            where bm.batch_id = '00000000-0000-4000-b000-0000000000b1' and p.role = 'student' and p.status = 'active'),
          'P2: a former student with an attempt on this batch''s tests is counted');

select * from finish();
rollback;
