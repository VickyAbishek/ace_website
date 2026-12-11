-- Local and CI fixtures only (TEST-PLAN §2). `supabase db reset` loads this; production never does.
-- Every seeded login uses the password below with the local-only email provider (E2E storageState).
-- Emails use example.com, which is reserved and never delivers mail.

-- 1. People known before they sign in (the link trigger attaches their auth user below).
insert into public.people (id, email, full_name, role, status, roll_no, status_reason) values
  ('00000000-0000-4000-a000-0000000000a1', 'admin.a@example.com',   'Anitha Admin',   'admin',   'active',   null,  null),
  ('00000000-0000-4000-a000-0000000000a2', 'admin.b@example.com',   'Bala Admin',     'admin',   'active',   null,  null),
  ('00000000-0000-4000-a000-000000000011', 'teacher.t1@example.com', 'Tamil Teacher',  'teacher', 'active',   null,  null),
  ('00000000-0000-4000-a000-000000000012', 'teacher.t2@example.com', 'Thiru Teacher',  'teacher', 'active',   null,  null),
  ('00000000-0000-4000-a000-000000000021', 'student.s1@example.com', 'Selvi Student',  'student', 'active',   'R001', null),
  ('00000000-0000-4000-a000-000000000022', 'student.s2@example.com', 'Senthil Student','student', 'active',   'R002', null),
  ('00000000-0000-4000-a000-000000000023', 'student.s3@example.com', 'Sara Student',   'student', 'active',   'R003', null),
  ('00000000-0000-4000-a000-000000000024', 'student.s4@example.com', 'Suresh Student', 'student', 'active',   'R004', null),
  ('00000000-0000-4000-a000-0000000000d1', 'disabled.d1@example.com','Divya Disabled', 'student', 'disabled', 'R005', 'Course finished. Call the office to rejoin.'),
  ('00000000-0000-4000-a000-000000000031', 'prereg.r1@example.com',  'Ravi Preregistered', 'student', 'active', 'R006', null);

-- 2. Auth users with a password (email provider, local/CI only). pending.p1 has no people row,
--    so the trigger creates one with status 'pending'. prereg.r1 never signs in.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                        confirmation_token, email_change, email_change_token_new, recovery_token)
select '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', u.email,
       extensions.crypt('local-e2e-password', extensions.gen_salt('bf')), now(),
       '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', u.full_name), now(), now(),
       '', '', '', ''
from (values
  ('admin.a@example.com', 'Anitha Admin'), ('admin.b@example.com', 'Bala Admin'),
  ('teacher.t1@example.com', 'Tamil Teacher'), ('teacher.t2@example.com', 'Thiru Teacher'),
  ('student.s1@example.com', 'Selvi Student'), ('student.s2@example.com', 'Senthil Student'),
  ('student.s3@example.com', 'Sara Student'), ('student.s4@example.com', 'Suresh Student'),
  ('disabled.d1@example.com', 'Divya Disabled'), ('pending.p1@example.com', 'Priya Pending')
) as u(email, full_name);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u where u.email like '%@example.com';

-- 3. Batches and members: B1 → TNPSC Group 4 (t1, s1, s2, d1), B2 → SSC CGL (t2, s3). s4 has no batch.
insert into public.batches (id, name, category_id, starts_on, ends_on)
select '00000000-0000-4000-b000-0000000000b1'::uuid, 'B1 TNPSC Group 4 Morning', id, current_date - 30, current_date + 150
  from public.exam_categories where name = 'TNPSC Group 4'
union all
select '00000000-0000-4000-b000-0000000000b2'::uuid, 'B2 SSC CGL Evening', id, current_date - 30, current_date + 150
  from public.exam_categories where name = 'SSC CGL';

insert into public.batch_members (batch_id, person_id) values
  ('00000000-0000-4000-b000-0000000000b1', '00000000-0000-4000-a000-000000000011'),
  ('00000000-0000-4000-b000-0000000000b1', '00000000-0000-4000-a000-000000000021'),
  ('00000000-0000-4000-b000-0000000000b1', '00000000-0000-4000-a000-000000000022'),
  ('00000000-0000-4000-b000-0000000000b1', '00000000-0000-4000-a000-0000000000d1'),
  ('00000000-0000-4000-b000-0000000000b2', '00000000-0000-4000-a000-000000000012'),
  ('00000000-0000-4000-b000-0000000000b2', '00000000-0000-4000-a000-000000000023');

-- 4. Subjects and topics.
insert into public.subjects (id, name) values
  ('00000000-0000-4000-c000-0000000000c1', 'Maths'),
  ('00000000-0000-4000-c000-0000000000c2', 'General Tamil');
insert into public.topics (subject_id, name) values
  ('00000000-0000-4000-c000-0000000000c1', 'Percentages'),
  ('00000000-0000-4000-c000-0000000000c1', 'Time and work'),
  ('00000000-0000-4000-c000-0000000000c2', 'Grammar');
