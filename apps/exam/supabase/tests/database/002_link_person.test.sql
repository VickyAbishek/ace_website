-- Linking a Google sign-in to a person (PLAN §7; TEST-PLAN AUTH-01..05).
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

-- AUTH-01: a pre-registered person is linked on first login, and the login is recorded.
select tests.create_auth_user('prereg.r1@example.com', 'Ravi From Google');
select is((select auth_user_id from public.people where email = 'prereg.r1@example.com'),
          (select id from auth.users where email = 'prereg.r1@example.com'), 'AUTH-01: auth user linked to the pre-registered row');
select isnt((select last_login_at from public.people where email = 'prereg.r1@example.com'), null, 'AUTH-01: last_login_at is set');
select is((select full_name from public.people where email = 'prereg.r1@example.com'), 'Ravi Preregistered',
          'AUTH-01: the name the admin entered is kept');
select is((select status::text from public.people where email = 'prereg.r1@example.com'), 'active', 'AUTH-01: stays active');

-- AUTH-02: an unknown email becomes a pending student with the Google name.
select tests.create_auth_user('new.person@example.com', 'New Person');
select results_eq(
  $$ select role::text, status::text, full_name from public.people where email = 'new.person@example.com' $$,
  $$ values ('student'::text, 'pending'::text, 'New Person'::text) $$,
  'AUTH-02: unknown email → pending student named from Google');

-- AUTH-03: matching ignores case and surrounding spaces.
insert into public.people (email, full_name, status) values ('mixed.case@example.com', 'Mixed Case', 'active');
select tests.create_auth_user('  Mixed.CASE@Example.com ', 'Mixed');
select isnt((select auth_user_id from public.people where email = 'mixed.case@example.com'), null,
            'AUTH-03: case and whitespace differences still link');
select is((select count(*)::int from public.people where email = 'mixed.case@example.com'), 1, 'AUTH-03: no duplicate row');

-- AUTH-04: an email already linked to another auth user creates nothing and is audited.
select tests.create_auth_user('STUDENT.S1@example.com ', 'Impostor');
select is((select count(*)::int from public.people where email = 'student.s1@example.com'), 1, 'AUTH-04: no second row');
select isnt((select auth_user_id from public.people where email = 'student.s1@example.com'),
            (select id from auth.users where email = 'STUDENT.S1@example.com '), 'AUTH-04: the original link is kept');
select is((select count(*)::int from public.audit_log
            where action = 'LOGIN_CONFLICT' and entity_id = tests.person_id('student.s1@example.com')), 1,
          'AUTH-04: one LOGIN_CONFLICT audit row');

-- A later sign-in updates last_login_at.
update public.people set last_login_at = now() - interval '1 day' where email = 'student.s2@example.com';
update auth.users set last_sign_in_at = now() where email = 'student.s2@example.com';
select ok((select last_login_at > now() - interval '1 minute' from public.people where email = 'student.s2@example.com'),
          'a new sign-in refreshes last_login_at');

-- An unverified email links nothing until it is confirmed (security review).
insert into public.people (email, full_name, status) values ('unverified@example.com', 'Unverified', 'active');
select tests.create_auth_user('unverified@example.com', 'Claimant', p_verified => false);
select is((select auth_user_id from public.people where email = 'unverified@example.com'), null,
          'an unverified email does not claim a pre-registered row');
select is((select count(*)::int from public.people where email = 'unverified@example.com'), 1, 'and creates no row');
update auth.users set email_confirmed_at = now() where email = 'unverified@example.com';
select isnt((select auth_user_id from public.people where email = 'unverified@example.com'), null,
            'confirming the email links it');

-- AUTH-05: the trigger never blocks sign-in, even when it fails internally.
alter table public.people add constraint __force_fail check (email::text <> 'broken@example.com') not valid;
select lives_ok($$ select tests.create_auth_user('broken@example.com', 'Broken') $$,
                'AUTH-05: an internal failure in the link trigger does not block creating the auth user');

select * from finish();
rollback;
