-- SECURITY-REVIEW N1: a sign-in claims a pre-registered person (or creates a pending one) only through Google,
-- unless private.settings has email_links = on, which only the local/CI seed sets. So production stays safe even
-- if the email provider were left on by mistake. PLAN §11 still turns that provider off at launch.

create table private.settings (
  key text primary key,
  value text not null
);
alter table private.settings enable row level security;

create function private.email_links_allowed() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select value = 'on' from private.settings where key = 'email_links'), false);
$$;
revoke all on function private.email_links_allowed() from public, anon, authenticated;

-- Same as 20261211060500, with the provider check.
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
    -- Only Google proves who owns an address in production; email-provider accounts link only where the
    -- local seed allows it (SECURITY-REVIEW N1). A returning person keeps working either way.
    if coalesce(new.raw_app_meta_data ->> 'provider', '') <> 'google' and not private.email_links_allowed()
       and not exists (select 1 from public.people where auth_user_id = new.id) then
      return new;
    end if;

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
