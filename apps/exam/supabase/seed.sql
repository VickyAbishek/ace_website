-- Local and CI fixtures only (TEST-PLAN §2). `supabase db reset` loads this; production never does.
-- Every seeded login uses the password below with the local-only email provider (E2E storageState).
-- Emails use example.com, which is reserved and never delivers mail.

-- 0. Seeded logins use the email provider, so let them link (production never runs this; SECURITY-REVIEW N1).
insert into private.settings (key, value) values ('email_links', 'on');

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

-- 5. Questions (Phase 2), written through the same path as the RPCs so keys and versions are consistent.
--    t1 owns a bilingual single-correct and a numeric question; t2 owns a multiple-correct one.
select private.insert_question(private.normalise_question(q.payload), q.owner)
  from (values
    ('00000000-0000-4000-a000-000000000011'::uuid, jsonb_build_object(
      'type', 'single', 'subject_id', '00000000-0000-4000-c000-0000000000c1', 'difficulty', 2, 'tags', jsonb_build_array('Seed'),
      'category_ids', (select jsonb_agg(id) from public.exam_categories where name = 'TNPSC Group 4'),
      'stem', 'What is 20% of 150?', 'stem_ta', '150 இல் 20% என்ன?',
      'explanation', '$0.2 \times 150 = 30$', 'explanation_ta', '$0.2 \times 150 = 30$',
      'options', jsonb_build_array(
        jsonb_build_object('text', '20', 'text_ta', '20'), jsonb_build_object('text', '30', 'text_ta', '30', 'correct', true),
        jsonb_build_object('text', '35', 'text_ta', '35'), jsonb_build_object('text', '45', 'text_ta', '45')))),
    ('00000000-0000-4000-a000-000000000011'::uuid, jsonb_build_object(
      'type', 'numeric', 'subject_id', '00000000-0000-4000-c000-0000000000c1', 'difficulty', 3,
      'stem', 'A can finish a job in 6 days and B in 3 days. In how many days do they finish it together?',
      'numeric_min', 2, 'numeric_max', 2)),
    ('00000000-0000-4000-a000-000000000012'::uuid, jsonb_build_object(
      'type', 'multiple', 'subject_id', '00000000-0000-4000-c000-0000000000c2',
      'category_ids', (select jsonb_agg(id) from public.exam_categories where name in ('TNPSC Group 4', 'TNPSC Group 2')),
      'stem', 'Which of these are vowels (உயிர் எழுத்து)?',
      'options', jsonb_build_array(
        jsonb_build_object('text', 'அ', 'correct', true), jsonb_build_object('text', 'க'),
        jsonb_build_object('text', 'இ', 'correct', true))))
  ) as q(owner, payload);

-- 6. More of t1's questions (Phase 3): twelve single-correct Maths questions over two topics and three
--    difficulties, so smart pick and the builder have something to choose from.
select private.insert_question(private.normalise_question(jsonb_build_object(
         'type', 'single', 'subject_id', '00000000-0000-4000-c000-0000000000c1',
         'topic_id', (select id from public.topics where name = case when n % 2 = 0 then 'Percentages' else 'Time and work' end),
         'difficulty', 1 + n % 3, 'tags', jsonb_build_array('Seed'),
         'category_ids', (select jsonb_agg(id) from public.exam_categories where name = 'TNPSC Group 4'),
         'stem', format('Seed sum %s: what is %s + %s?', n, n, n),
         'explanation', format('CANARY-EXPL-SUM-%s', n),
         'options', jsonb_build_array(
           jsonb_build_object('text', (2 * n)::text, 'correct', true), jsonb_build_object('text', (2 * n + 1)::text),
           jsonb_build_object('text', (2 * n - 1)::text), jsonb_build_object('text', (n * n + 3)::text)))),
       '00000000-0000-4000-a000-000000000011')
  from generate_series(1, 12) n;

-- 7. Tests (TEST-PLAN §2; the ones needing attempts arrive with Phases 4-5). Built as drafts, then published,
--    because items can only be written while a test is a draft.
insert into public.tests (id, title, owner_id, category_id, mode, duration_minutes, opens_at, closes_at, marking_preset,
                          default_marks, default_negative, answer_not_known_option, blank_penalty, evaluation_mode, max_attempts) values
  ('00000000-0000-4000-e000-0000000000e1', 'T-DRAFT Percentages practice set', '00000000-0000-4000-a000-000000000011',
   (select id from public.exam_categories where name = 'TNPSC Group 4'), 'exam', 30, null, null, 'none', 1, 0, false, 0, 'teacher', 1),
  ('00000000-0000-4000-e000-0000000000e2', 'T-UPCOMING Weekly mock 1', '00000000-0000-4000-a000-000000000011',
   (select id from public.exam_categories where name = 'TNPSC Group 4'), 'exam', 30, now() + interval '1 day',
   now() + interval '1 day 3 hours', 'ssc', 2, 0.5, false, 0, 'teacher', 1),
  ('00000000-0000-4000-e000-0000000000e3', 'T-OPEN Live mock', '00000000-0000-4000-a000-000000000011',
   (select id from public.exam_categories where name = 'TNPSC Group 4'), 'exam', 30, now() - interval '1 hour',
   now() + interval '2 hours', 'none', 1, 0, false, 0, 'teacher', 1),
  ('00000000-0000-4000-e000-0000000000e4', 'T-TNPSC Group 4 model test', '00000000-0000-4000-a000-000000000011',
   (select id from public.exam_categories where name = 'TNPSC Group 4'), 'exam', 30, now() - interval '1 hour',
   now() + interval '2 hours', 'tnpsc', 1.5, 0, true, 0.5, 'teacher', 1),
  ('00000000-0000-4000-e000-0000000000e5', 'T-PRACTICE Percentages drill', '00000000-0000-4000-a000-000000000011',
   (select id from public.exam_categories where name = 'TNPSC Group 4'), 'practice', null, now() - interval '1 day',
   null, 'none', 1, 0, false, 0, 'instant', null),
  ('00000000-0000-4000-e000-0000000000e6', 'T-B2 SSC warm-up', '00000000-0000-4000-a000-000000000012',
   (select id from public.exam_categories where name = 'SSC CGL'), 'exam', 20, now() + interval '2 days',
   now() + interval '2 days 2 hours', 'ssc', 2, 0.5, false, 0, 'teacher', 1);

insert into public.test_sections (id, test_id, title, position)
select ('00000000-0000-4000-e100-0000000000e' || n)::uuid, ('00000000-0000-4000-e000-0000000000e' || n)::uuid, 'Section 1', 1
  from generate_series(1, 6) n;

-- Each of t1's tests takes four "Seed sum" questions (T-B2 takes t2's vowels question).
insert into public.test_items (test_id, section_id, position, question_id, question_version_id)
select ('00000000-0000-4000-e000-0000000000e' || t)::uuid, ('00000000-0000-4000-e100-0000000000e' || t)::uuid,
       row_number() over (partition by t order by q.number), q.id, q.current_version_id
  from generate_series(1, 5) t
  join public.questions q on true
  join public.question_versions v on v.id = q.current_version_id
 where v.stem ~ ('^Seed sum (' || (t * 2 - 1) || '|' || (t * 2) || '|' || (t * 2 + 1) || '|' || (t * 2 + 2) || '):');
insert into public.test_items (test_id, section_id, position, question_id, question_version_id)
select '00000000-0000-4000-e000-0000000000e6', '00000000-0000-4000-e100-0000000000e6', 1, q.id, q.current_version_id
  from public.questions q join public.question_versions v on v.id = q.current_version_id
 where v.stem like 'Which of these are vowels%';

insert into public.test_assignments (test_id, batch_id, person_id) values
  ('00000000-0000-4000-e000-0000000000e2', '00000000-0000-4000-b000-0000000000b1', null),
  ('00000000-0000-4000-e000-0000000000e3', '00000000-0000-4000-b000-0000000000b1', null),
  ('00000000-0000-4000-e000-0000000000e3', null, '00000000-0000-4000-a000-000000000024'),
  ('00000000-0000-4000-e000-0000000000e4', '00000000-0000-4000-b000-0000000000b1', null),
  ('00000000-0000-4000-e000-0000000000e5', '00000000-0000-4000-b000-0000000000b1', null),
  ('00000000-0000-4000-e000-0000000000e6', '00000000-0000-4000-b000-0000000000b2', null);

-- Publish all but T-DRAFT: freeze marks, then flip the status.
update public.test_items i set marks = t.default_marks, negative_marks = t.default_negative
  from public.tests t where t.id = i.test_id and t.id <> '00000000-0000-4000-e000-0000000000e1';
update public.tests set status = 'published', published_at = now() - interval '2 days'
 where id <> '00000000-0000-4000-e000-0000000000e1';

-- 8. Questions for the result fixtures (Phase 5), in General Tamil so Phase 3's Maths usage counts stay as they are.
--    Explanations carry CANARY-EXPL-RES-n and the numeric key uses the canary range 7777.777-7777.778 (TEST-PLAN §2).
select private.insert_question(private.normalise_question(jsonb_build_object(
         'type', 'single', 'subject_id', '00000000-0000-4000-c000-0000000000c2', 'difficulty', 2,
         'stem', format('Result check %s: which letter comes %s in the Tamil vowels?', n,
                        (array['first', 'second', 'third', 'fourth', 'fifth', 'sixth'])[n]),
         'explanation', format('CANARY-EXPL-RES-%s', n),
         'options', jsonb_build_array(
           jsonb_build_object('text', (array['அ', 'ஆ', 'இ', 'ஈ', 'உ', 'ஊ'])[n], 'correct', true),
           jsonb_build_object('text', (array['க', 'ங', 'ச', 'ஞ', 'ட', 'ண'])[n]),
           jsonb_build_object('text', (array['ப', 'ம', 'ய', 'ர', 'ல', 'வ'])[n]),
           jsonb_build_object('text', (array['ழ', 'ள', 'ற', 'ன', 'ஜ', 'ஷ'])[n])))),
       '00000000-0000-4000-a000-000000000011')
  from generate_series(1, 6) n;
select private.insert_question(private.normalise_question(q), '00000000-0000-4000-a000-000000000011')
  from (values
    (jsonb_build_object(
      'type', 'single', 'subject_id', '00000000-0000-4000-c000-0000000000c2', 'difficulty', 1,
      'stem', 'Result check bilingual: how many vowels does Tamil have?', 'stem_ta', 'தமிழில் எத்தனை உயிர் எழுத்துகள் உள்ளன?',
      'explanation', 'CANARY-EXPL-RES-B: 12 (அ to ஔ)', 'explanation_ta', 'CANARY-EXPL-RES-B: 12 (அ முதல் ஔ வரை)',
      'options', jsonb_build_array(
        jsonb_build_object('text', '10', 'text_ta', '10'), jsonb_build_object('text', '12', 'text_ta', '12', 'correct', true),
        jsonb_build_object('text', '18', 'text_ta', '18'), jsonb_build_object('text', '247', 'text_ta', '247')))),
    (jsonb_build_object(
      'type', 'numeric', 'subject_id', '00000000-0000-4000-c000-0000000000c2', 'difficulty', 3,
      'stem', 'Result check numeric: enter 7777.7775', 'explanation', 'CANARY-EXPL-RES-N',
      'numeric_min', 7777.777, 'numeric_max', 7777.778))
  ) as x(q);

-- 9. Tests with results (Phase 5): T-CLOSED (closed, not evaluated), T-EVALUATED (evaluated, not released),
--    T-RELEASED (evaluated and released) with attempts by s1 and s2, and T-INSTANT (instant marking, open).
--    T-RELEASED has two sections and the bilingual and numeric questions, so the review shows Tamil and a numeric key.
insert into public.tests (id, title, owner_id, category_id, mode, duration_minutes, opens_at, closes_at, marking_preset,
                          default_marks, default_negative, answer_not_known_option, blank_penalty, evaluation_mode, max_attempts) values
  ('00000000-0000-4000-e000-0000000000e7', 'T-CLOSED Weekly mock 0', '00000000-0000-4000-a000-000000000011',
   (select id from public.exam_categories where name = 'TNPSC Group 4'), 'exam', 30, now() - interval '1 day 2 hours',
   now() - interval '1 day', 'ssc', 2, 0.5, false, 0, 'teacher', 1),
  ('00000000-0000-4000-e000-0000000000e8', 'T-EVALUATED Unit test 2', '00000000-0000-4000-a000-000000000011',
   (select id from public.exam_categories where name = 'TNPSC Group 4'), 'exam', 30, now() - interval '3 days 2 hours',
   now() - interval '3 days', 'ssc', 2, 0.5, false, 0, 'teacher', 1),
  ('00000000-0000-4000-e000-0000000000e9', 'T-RELEASED Unit test 1', '00000000-0000-4000-a000-000000000011',
   (select id from public.exam_categories where name = 'TNPSC Group 4'), 'exam', 30, now() - interval '5 days 2 hours',
   now() - interval '5 days', 'ssc', 2, 0.5, false, 0, 'teacher', 1),
  ('00000000-0000-4000-e000-0000000000ea', 'T-INSTANT Quick check', '00000000-0000-4000-a000-000000000011',
   (select id from public.exam_categories where name = 'TNPSC Group 4'), 'exam', 30, now() - interval '1 hour',
   now() + interval '2 hours', 'none', 1, 0, false, 0, 'instant', 1);

insert into public.test_sections (id, test_id, title, position) values
  ('00000000-0000-4000-e100-0000000000e7', '00000000-0000-4000-e000-0000000000e7', 'Section 1', 1),
  ('00000000-0000-4000-e100-0000000000e8', '00000000-0000-4000-e000-0000000000e8', 'Section 1', 1),
  ('00000000-0000-4000-e100-0000000000e9', '00000000-0000-4000-e000-0000000000e9', 'Arithmetic', 1),
  ('00000000-0000-4000-e101-0000000000e9', '00000000-0000-4000-e000-0000000000e9', 'Sums', 2),
  ('00000000-0000-4000-e100-0000000000ea', '00000000-0000-4000-e000-0000000000ea', 'Section 1', 1);

insert into public.test_items (test_id, section_id, position, question_id, question_version_id)
select x.test_id, x.section_id, row_number() over (partition by x.section_id order by x.sort), q.id, q.current_version_id
  from (values
    ('00000000-0000-4000-e000-0000000000e7'::uuid, '00000000-0000-4000-e100-0000000000e7'::uuid, '^Result check (1|2|3|4):', 1),
    ('00000000-0000-4000-e000-0000000000e8', '00000000-0000-4000-e100-0000000000e8', '^Result check (3|4|5|6):', 1),
    ('00000000-0000-4000-e000-0000000000e9', '00000000-0000-4000-e100-0000000000e9', '^Result check bilingual', 1),
    ('00000000-0000-4000-e000-0000000000e9', '00000000-0000-4000-e100-0000000000e9', '^Result check numeric', 2),
    ('00000000-0000-4000-e000-0000000000e9', '00000000-0000-4000-e101-0000000000e9', '^Result check (1|2):', 3),
    ('00000000-0000-4000-e000-0000000000ea', '00000000-0000-4000-e100-0000000000ea', '^Result check (1|2|5|6):', 1)
  ) as x(test_id, section_id, pattern, sort)
  join public.questions q on true
  join public.question_versions v on v.id = q.current_version_id
 where v.stem ~ x.pattern;

insert into public.test_assignments (test_id, batch_id, person_id)
select ('00000000-0000-4000-e000-0000000000' || t)::uuid, '00000000-0000-4000-b000-0000000000b1', null
  from unnest(array['e7', 'e8', 'e9', 'ea']) t;

update public.test_items i set marks = t.default_marks, negative_marks = t.default_negative
  from public.tests t where t.id = i.test_id and t.status = 'draft' and t.id <> '00000000-0000-4000-e000-0000000000e1';
update public.tests set status = 'published', published_at = opens_at - interval '1 day'
 where status = 'draft' and id <> '00000000-0000-4000-e000-0000000000e1';

-- Attempts: s1 and s2 on each closed test. Pattern letters per item in paper order: C correct, W wrong, B blank.
insert into public.attempts (id, test_id, person_id, attempt_no, status, started_at, deadline_at, submitted_at,
                             item_order, option_order)
select x.id, t.id, x.person_id, 1, 'submitted', t.opens_at + interval '5 minutes', t.opens_at + interval '35 minutes',
       t.opens_at + interval '30 minutes',
       (select array_agg(i.id order by s.position, i.position) from public.test_items i
          join public.test_sections s on s.id = i.section_id where i.test_id = t.id),
       (select coalesce(jsonb_object_agg(i.id, (select jsonb_agg(o -> 'id') from jsonb_array_elements(v.options) o)), '{}'::jsonb)
          from public.test_items i join public.question_versions v on v.id = i.question_version_id
         where i.test_id = t.id and jsonb_array_length(v.options) > 0)
  from (values
    ('00000000-0000-4000-f000-0000000000e7'::uuid, '00000000-0000-4000-e000-0000000000e7'::uuid, '00000000-0000-4000-a000-000000000021'::uuid),
    ('00000000-0000-4000-f001-0000000000e7', '00000000-0000-4000-e000-0000000000e7', '00000000-0000-4000-a000-000000000022'),
    ('00000000-0000-4000-f000-0000000000e8', '00000000-0000-4000-e000-0000000000e8', '00000000-0000-4000-a000-000000000021'),
    ('00000000-0000-4000-f001-0000000000e8', '00000000-0000-4000-e000-0000000000e8', '00000000-0000-4000-a000-000000000022'),
    ('00000000-0000-4000-f000-0000000000e9', '00000000-0000-4000-e000-0000000000e9', '00000000-0000-4000-a000-000000000021'),
    ('00000000-0000-4000-f001-0000000000e9', '00000000-0000-4000-e000-0000000000e9', '00000000-0000-4000-a000-000000000022')
  ) as x(id, test_id, person_id)
  join public.tests t on t.id = x.test_id;

insert into public.attempt_answers (attempt_id, test_item_id, selected_option_ids, numeric_value, time_spent_ms, saved_at)
select a.id, i.id,
       case when q.type <> 'numeric' and p.c = 'C' then k.correct_option_ids
            when q.type <> 'numeric' and p.c = 'W' then array[(
              select o ->> 'id' from jsonb_array_elements(v.options) o
               where not (o ->> 'id') = any (k.correct_option_ids) limit 1)] end,
       case when q.type = 'numeric' and p.c = 'C' then k.numeric_min
            when q.type = 'numeric' and p.c = 'W' then k.numeric_min + 1 end,
       20000 + 5000 * x.n, a.submitted_at - interval '1 minute'
  from (values
    ('00000000-0000-4000-f000-0000000000e7'::uuid, 'CCCW'), ('00000000-0000-4000-f001-0000000000e7', 'CWBC'),
    ('00000000-0000-4000-f000-0000000000e8', 'CCWB'), ('00000000-0000-4000-f001-0000000000e8', 'WWCC'),
    ('00000000-0000-4000-f000-0000000000e9', 'CCCW'), ('00000000-0000-4000-f001-0000000000e9', 'CWBC')
  ) as pat(attempt_id, pattern)
  join public.attempts a on a.id = pat.attempt_id
  cross join lateral unnest(a.item_order) with ordinality x(item_id, n)
  join public.test_items i on i.id = x.item_id
  join public.question_versions v on v.id = i.question_version_id
  join public.questions q on q.id = i.question_id
  join private.question_keys k on k.version_id = v.id
  cross join lateral (select substr(pat.pattern, x.n::int, 1) as c) p
 where p.c <> 'B';

-- Grade T-EVALUATED and T-RELEASED as "Start evaluation" would, then release T-RELEASED.
select private.evaluate_attempts(id) from public.tests
 where id in ('00000000-0000-4000-e000-0000000000e8', '00000000-0000-4000-e000-0000000000e9');
update public.tests set evaluated_at = closes_at + interval '1 hour', evaluated_by = owner_id, evaluation_runs = 1
 where id in ('00000000-0000-4000-e000-0000000000e8', '00000000-0000-4000-e000-0000000000e9');
update public.tests set results_released_at = closes_at + interval '2 hours'
 where id = '00000000-0000-4000-e000-0000000000e9';

-- Phase 6b: the seed tests model fixed result states (closed, evaluated, released), so automatic publication is
-- off for them; otherwise pg_cron would publish T-CLOSED and T-EVALUATED a minute after `db reset`.
-- Scheduled release is covered by pgTAP 012_scheduled_release.
update public.tests set results_release_at = null where results_release_at is not null;
