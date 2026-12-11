-- pgTAP helpers (TEST-PLAN §1). Loaded after seed.sql on `supabase db reset`, so local and CI only;
-- production never has the `tests` schema. Modelled on basejump's supabase-test-helpers, trimmed to what we use.
create schema if not exists tests;
grant usage on schema tests to anon, authenticated;

-- Act as the auth user with this email, exactly as PostgREST would (role + JWT claims), until the
-- transaction ends or tests.as_superuser() is called.
create or replace function tests.authenticate_as(p_email text) returns void
language plpgsql as $$
declare v_id uuid;
begin
  reset role;
  select id into v_id from auth.users where email = p_email;
  if v_id is null then raise exception 'tests.authenticate_as: no auth user %', p_email; end if;
  perform set_config('request.jwt.claims',
    json_build_object('sub', v_id, 'email', p_email, 'role', 'authenticated', 'aud', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

-- Act as a visitor with only the publishable (anon) key.
create or replace function tests.authenticate_as_anon() returns void
language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('role', 'anon', true);
end $$;

-- Create an auth user (fires the link trigger) and return its id. Call as superuser.
-- Google sign-ins arrive with a verified email; pass p_verified => false to model an unconfirmed signup.
create or replace function tests.create_auth_user(p_email text, p_full_name text default null, p_verified boolean default true)
returns uuid language plpgsql as $$
declare v_id uuid := gen_random_uuid();
begin
  insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', p_email,
          case when p_verified then now() end,
          '{"provider":"google","providers":["google"]}',
          case when p_full_name is null then '{}'::jsonb else jsonb_build_object('full_name', p_full_name) end,
          now(), now());
  return v_id;
end $$;

-- Seeded person id by email, readable whatever role is active (security definer).
create or replace function tests.person_id(p_email text) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.people where email = p_email::extensions.citext;
$$;

-- The code of the error a statement raises (null if none), for checking coded RPC errors.
create or replace function tests.error_code(p_sql text) returns text
language plpgsql as $$
begin
  execute p_sql;
  return null;
exception when others then
  return sqlerrm;
end $$;

grant execute on all functions in schema tests to anon, authenticated;
