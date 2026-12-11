-- Link a sign-in to a people row only once its email is verified (security review of 20261211060200).
-- Google always returns a verified email. Without this check, an unconfirmed email signup (should the
-- email provider ever be enabled outside local/CI) could claim a pre-registered person's row.
-- The trigger also fires when email_confirmed_at is set, so a later confirmation links as usual.

create or replace function private.link_person() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_email text;
  v_person public.people;
  v_name text;
begin
  begin
    if new.email is null or btrim(new.email) = '' or new.email_confirmed_at is null then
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

drop trigger on_auth_user_signed_in on auth.users;
create trigger on_auth_user_signed_in
  after update of email, email_confirmed_at, last_sign_in_at on auth.users
  for each row
  when (old.email is distinct from new.email
        or old.email_confirmed_at is distinct from new.email_confirmed_at
        or old.last_sign_in_at is distinct from new.last_sign_in_at)
  execute function private.link_person();
