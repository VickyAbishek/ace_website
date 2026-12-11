-- Phase 1: link a Google sign-in to a people row (PLAN §7 "First login", TEST-PLAN AUTH-01..05).
--
-- Runs on every new auth user and on every sign-in (last_sign_in_at changes):
--   * already linked to this auth user      → record the login
--   * a row with this email and no auth user → link it (pre-registered person)
--   * a row with this email linked elsewhere → link nothing, audit LOGIN_CONFLICT (an admin resolves it)
--   * no row                                 → create a pending student with the Google name
-- It must never raise: a failure here would block sign-in. Errors become a warning in the logs.

create function private.link_person() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_email text;
  v_person public.people;
  v_name text;
begin
  begin
    if new.email is null or btrim(new.email) = '' then
      return new;
    end if;
    v_email := lower(btrim(new.email));

    update public.people set last_login_at = now() where auth_user_id = new.id;
    if found then
      return new;
    end if;

    select * into v_person from public.people where email = v_email::extensions.citext for update;
    if found then
      if v_person.auth_user_id is null then
        update public.people set auth_user_id = new.id, last_login_at = now() where id = v_person.id;
      else
        perform private.audit(null, 'LOGIN_CONFLICT', 'people', v_person.id,
                              jsonb_build_object('auth_user_id', new.id));
      end if;
      return new;
    end if;

    v_name := left(btrim(coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
      split_part(v_email, '@', 1))), 120);

    insert into public.people (auth_user_id, email, full_name, role, status, last_login_at)
    values (new.id, v_email, v_name, 'student', 'pending', now());
  exception when others then
    raise warning 'private.link_person failed for auth user %: % (SQLSTATE %)', new.id, sqlerrm, sqlstate;
  end;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.link_person();

create trigger on_auth_user_signed_in
  after update of email, last_sign_in_at on auth.users
  for each row
  when (old.email is distinct from new.email or old.last_sign_in_at is distinct from new.last_sign_in_at)
  execute function private.link_person();
