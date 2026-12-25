-- SECURITY-REVIEW N1: outside local/CI only a Google sign-in may claim a pre-registered person. A verified
-- email-provider account (if that provider were ever left on in production) links nobody, unless the
-- local seed has switched email links on.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

insert into public.people (id, email, full_name, role, status)
values ('00000000-0000-4000-a000-0000000000e1', 'claim.me@example.com', 'Claim Me', 'teacher', 'active'),
       ('00000000-0000-4000-a000-0000000000e2', 'claim.two@example.com', 'Claim Two', 'teacher', 'active');

create function tests.email_user(p_email text) returns uuid language plpgsql as $$
declare v uuid := gen_random_uuid();
begin
  insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', v, 'authenticated', 'authenticated', p_email, now(),
          '{"provider":"email","providers":["email"]}', '{}', now(), now());
  return v;
end $$;
create function tests.linked(p uuid) returns uuid language sql stable as $$
  select auth_user_id from public.people where id = p;
$$;

select ok(private.email_links_allowed(), 'the local seed allows email links (E2E logins)');
delete from private.settings where key = 'email_links';
select ok(not private.email_links_allowed(), 'without the seed (production) they are off');

select tests.email_user('claim.me@example.com') as e \gset
select is(tests.linked('00000000-0000-4000-a000-0000000000e1'), null,
          'a verified email-provider account does not claim a pre-registered person');
select tests.create_auth_user('claim.two@example.com') as g \gset
select is(tests.linked('00000000-0000-4000-a000-0000000000e2'), :'g'::uuid, 'a Google sign-in still does');

select * from finish();
rollback;
