-- Phase 1: RPCs for identity and people management (PLAN §7, TEST-PLAN AUTH/ADM).
--
-- Rules for every RPC: SECURITY DEFINER with an empty search_path, fully qualified names, the caller's
-- identity only from auth.uid() (never a parameter, ADM-15), role checked first, arguments validated,
-- one audit row per admin mutation, coded errors via private.fail(), and server_now in every response.

-- ---------------------------------------------------------------- open to everyone
-- The only function anon may call (AUTH-13): a health check that also gives the client the server clock.
create function public.ping() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('ok', true, 'server_now', now());
$$;
grant execute on function public.ping() to anon, authenticated;

-- The caller's own status, for routing and the pending/disabled pages. It works for every status
-- (a disabled person must be able to read their own reason) and returns only the caller's own row.
create function public.my_status() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'person_id', p.id,
    'status', coalesce(p.status::text, 'unknown'),
    'role', p.role,
    'full_name', p.full_name,
    'status_reason', p.status_reason,
    'server_now', now())
  from (select 1) one
  left join public.people p on p.auth_user_id = (select auth.uid());
$$;
grant execute on function public.my_status() to authenticated;

-- ---------------------------------------------------------------- self service
create function public.update_my_profile(p_full_name text, p_phone text, p_preferred_language text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.require_active();
begin
  if p_full_name is null or length(btrim(p_full_name)) not between 1 and 120 then
    perform private.fail('INVALID_NAME');
  end if;
  if p_phone is not null and p_phone !~ '^[0-9+() -]{6,20}$' then
    perform private.fail('INVALID_PHONE');
  end if;
  if p_preferred_language not in ('en', 'ta') then
    perform private.fail('INVALID_LANGUAGE');
  end if;
  update public.people
     set full_name = btrim(p_full_name), phone = nullif(btrim(p_phone), ''), preferred_language = p_preferred_language
   where id = v_me;
  return jsonb_build_object('ok', true, 'server_now', now());
end $$;
grant execute on function public.update_my_profile(text, text, text) to authenticated;

-- ---------------------------------------------------------------- admin helpers (private)
-- Lock the target row and return it, or NOT_FOUND.
create function private.lock_person(p_person_id uuid) returns public.people
language plpgsql security definer set search_path = '' as $$
declare v public.people;
begin
  select * into v from public.people where id = p_person_id for update;
  if not found then perform private.fail('NOT_FOUND'); end if;
  return v;
end $$;

-- Refuse a change that would leave no active admin. Locks the admin rows so two admins
-- demoting each other at the same moment cannot both succeed.
create function private.assert_other_active_admin(p_person_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.people where role = 'admin' and status = 'active' for update;
  if not exists (select 1 from public.people
                  where role = 'admin' and status = 'active' and id <> p_person_id) then
    perform private.fail('LAST_ADMIN');
  end if;
end $$;

-- Resolve batch ids; every one must exist and not be archived.
create function private.assert_open_batches(p_batch_ids uuid[]) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if exists (select 1 from unnest(coalesce(p_batch_ids, '{}')) b(id)
              where not exists (select 1 from public.batches x where x.id = b.id and x.archived_at is null)) then
    perform private.fail('UNKNOWN_BATCH');
  end if;
end $$;

create function private.add_members(p_person_id uuid, p_batch_ids uuid[]) returns int
language plpgsql security definer set search_path = '' as $$
declare v_added int;
begin
  perform set_config('ace.audit_members_in_rpc', 'on', true);
  insert into public.batch_members (batch_id, person_id)
  select distinct b, p_person_id from unnest(coalesce(p_batch_ids, '{}')) b
  on conflict do nothing;
  get diagnostics v_added = row_count;
  perform set_config('ace.audit_members_in_rpc', 'off', true);
  return v_added;
end $$;

-- ---------------------------------------------------------------- admin RPCs
create function public.admin_approve(p_person_id uuid, p_role public.app_role, p_batch_ids uuid[] default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_admin();
  v public.people := private.lock_person(p_person_id);
begin
  if v.status = 'active' then perform private.fail('INVALID_STATE', 'already active'); end if;
  if p_role is null then perform private.fail('INVALID_ROLE'); end if;
  perform private.assert_open_batches(p_batch_ids);

  update public.people set status = 'active', role = p_role, status_reason = null where id = v.id;
  perform private.add_members(v.id, p_batch_ids);
  perform private.audit(v_me, 'PERSON_APPROVED', 'people', v.id,
    jsonb_build_object('from_status', v.status, 'role', p_role, 'batch_ids', to_jsonb(coalesce(p_batch_ids, '{}'))));
  return jsonb_build_object('ok', true, 'server_now', now());
end $$;

create function public.admin_reject(p_person_id uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_admin();
  v public.people := private.lock_person(p_person_id);
begin
  if v.status <> 'pending' then perform private.fail('INVALID_STATE', 'only pending people can be rejected'); end if;
  if p_reason is null or length(btrim(p_reason)) not between 1 and 300 then perform private.fail('INVALID_REASON'); end if;

  update public.people set status = 'disabled', status_reason = btrim(p_reason) where id = v.id;
  perform private.audit(v_me, 'PERSON_REJECTED', 'people', v.id, jsonb_build_object('reason', btrim(p_reason)));
  return jsonb_build_object('ok', true, 'server_now', now());
end $$;

create function public.admin_set_role(p_person_id uuid, p_role public.app_role)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_admin();
  v public.people := private.lock_person(p_person_id);
begin
  if p_role is null then perform private.fail('INVALID_ROLE'); end if;
  if v.status = 'pending' then perform private.fail('INVALID_STATE', 'approve pending people instead'); end if;
  if v.role = p_role then return jsonb_build_object('ok', true, 'changed', false, 'server_now', now()); end if;
  if v.role = 'admin' then
    if v.id = v_me then perform private.fail('SELF_CHANGE'); end if;
    perform private.assert_other_active_admin(v.id);
  end if;

  update public.people set role = p_role where id = v.id;
  perform private.audit(v_me, 'PERSON_ROLE_CHANGED', 'people', v.id, jsonb_build_object('from', v.role, 'to', p_role));
  return jsonb_build_object('ok', true, 'changed', true, 'server_now', now());
end $$;

create function public.admin_set_status(p_person_id uuid, p_status public.person_status, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_admin();
  v public.people := private.lock_person(p_person_id);
  v_reason text := nullif(btrim(p_reason), '');
begin
  if p_status is null or p_status = 'pending' then perform private.fail('INVALID_STATUS'); end if;
  if v.status = 'pending' then perform private.fail('INVALID_STATE', 'approve or reject pending people instead'); end if;
  if v_reason is not null and length(v_reason) > 300 then perform private.fail('INVALID_REASON'); end if;
  if v.status = p_status and v.status_reason is not distinct from v_reason then
    return jsonb_build_object('ok', true, 'changed', false, 'server_now', now());
  end if;
  if p_status = 'disabled' then
    if v.id = v_me then perform private.fail('SELF_CHANGE'); end if;
    if v.role = 'admin' and v.status = 'active' then perform private.assert_other_active_admin(v.id); end if;
  end if;

  update public.people
     set status = p_status, status_reason = case when p_status = 'disabled' then v_reason end
   where id = v.id;
  perform private.audit(v_me, 'PERSON_STATUS_CHANGED', 'people', v.id,
    jsonb_build_object('from', v.status, 'to', p_status, 'reason', v_reason));
  return jsonb_build_object('ok', true, 'changed', true, 'server_now', now());
end $$;

-- DPDP request: scrub personal data, keep the row (and later its attempts) for aggregate statistics.
create function public.admin_anonymise(p_person_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_admin();
  v public.people := private.lock_person(p_person_id);
begin
  if v.id = v_me then perform private.fail('SELF_CHANGE'); end if;
  if v.role = 'admin' and v.status = 'active' then perform private.assert_other_active_admin(v.id); end if;

  update public.people
     set full_name = 'Removed user',
         email = 'removed-' || left(encode(sha256(convert_to(v.id::text || v.email::text, 'UTF8')), 'hex'), 20) || '@anonymised.invalid',
         phone = null, roll_no = null, auth_user_id = null,
         status = 'disabled', status_reason = null, preferred_language = 'en'
   where id = v.id;
  if v.auth_user_id is not null then
    delete from auth.users where id = v.auth_user_id;   -- the Google identity holds the email too
  end if;
  perform private.audit(v_me, 'PERSON_ANONYMISED', 'people', v.id, '{}'::jsonb);
  return jsonb_build_object('ok', true, 'server_now', now());
end $$;

-- Bulk pre-registration from CSV (PLAN §8.2, ADM-05..07).
-- p_rows: [{ "email", "full_name", "roll_no"?, "phone"?, "role"? (student|teacher), "batches"? [names] }]
-- Dry run reports per-row errors and planned actions. A commit is all-or-nothing and idempotent.
-- Existing people (matched by email) get name, roll number, phone and batches updated (batches are only
-- added, never removed); their role, status and Google link are never changed here.
create function public.admin_upsert_people(p_rows jsonb, p_dry_run boolean default true)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_admin();
  v_total int;
  v_row jsonb;
  v_i int := 0;
  v_email text; v_name text; v_roll text; v_phone text; v_role text;
  v_batch_names text[]; v_batch_ids uuid[]; v_unknown text[];
  v_errors text[];
  v_existing public.people;
  v_action text;
  v_report jsonb := '[]'::jsonb;
  v_plan jsonb := '[]'::jsonb;
  v_seen_emails text[] := '{}';
  v_seen_rolls text[] := '{}';
  v_error_rows int := 0;
  v_counts jsonb := jsonb_build_object('create', 0, 'update', 0, 'unchanged', 0);
  v_item jsonb;
  v_person_id uuid;
begin
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then perform private.fail('INVALID_INPUT'); end if;
  v_total := jsonb_array_length(p_rows);
  if v_total not between 1 and 2000 then perform private.fail('INVALID_INPUT', 'between 1 and 2000 rows'); end if;

  for v_row in select value from jsonb_array_elements(p_rows) loop
    v_i := v_i + 1;
    v_errors := '{}';
    if jsonb_typeof(v_row) <> 'object' then
      v_report := v_report || jsonb_build_array(jsonb_build_object('row', v_i, 'email', null, 'action', 'error', 'errors', jsonb_build_array('ROW_INVALID')));
      v_error_rows := v_error_rows + 1;
      continue;
    end if;

    v_email := lower(btrim(coalesce(v_row ->> 'email', '')));
    v_name := btrim(coalesce(v_row ->> 'full_name', ''));
    v_roll := nullif(btrim(coalesce(v_row ->> 'roll_no', '')), '');
    v_phone := nullif(btrim(coalesce(v_row ->> 'phone', '')), '');
    v_role := lower(coalesce(nullif(btrim(v_row ->> 'role'), ''), 'student'));
    v_batch_names := case when jsonb_typeof(v_row -> 'batches') = 'array'
      then array(select distinct btrim(x) from jsonb_array_elements_text(v_row -> 'batches') x where btrim(x) <> '')
      else '{}' end;

    if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 254 then
      v_errors := v_errors || 'EMAIL_INVALID'::text;
    elsif v_email = any (v_seen_emails) then
      v_errors := v_errors || 'EMAIL_DUPLICATE_IN_FILE'::text;
    end if;
    v_seen_emails := v_seen_emails || v_email;

    if length(v_name) not between 1 and 120 then v_errors := v_errors || 'NAME_INVALID'::text; end if;
    if v_role not in ('student', 'teacher') then v_errors := v_errors || 'ROLE_INVALID'::text; end if;
    if v_phone is not null and v_phone !~ '^[0-9+() -]{6,20}$' then v_errors := v_errors || 'PHONE_INVALID'::text; end if;

    select * into v_existing from public.people where email = v_email::extensions.citext;

    if v_roll is not null then
      if length(v_roll) > 40 then
        v_errors := v_errors || 'ROLL_NO_INVALID'::text;
      elsif lower(v_roll) = any (v_seen_rolls) then
        v_errors := v_errors || 'ROLL_NO_DUPLICATE_IN_FILE'::text;
      elsif exists (select 1 from public.people p where p.roll_no = v_roll
                       and p.email <> v_email::extensions.citext) then
        v_errors := v_errors || 'ROLL_NO_TAKEN'::text;
      end if;
      v_seen_rolls := v_seen_rolls || lower(v_roll);
    end if;

    select coalesce(array_agg(b.id), '{}'), coalesce(array_agg(n) filter (where b.id is null), '{}')
      into v_batch_ids, v_unknown
      from unnest(v_batch_names) n
      left join public.batches b on b.name = n::extensions.citext and b.archived_at is null;
    v_batch_ids := array_remove(v_batch_ids, null);
    if cardinality(v_unknown) > 0 then
      v_errors := v_errors || ('BATCH_UNKNOWN:' || array_to_string(v_unknown, ';'));
    end if;

    if cardinality(v_errors) > 0 then
      v_action := 'error';
      v_error_rows := v_error_rows + 1;
    elsif v_existing.id is null then
      v_action := 'create';
    elsif v_existing.full_name = v_name
      and v_existing.roll_no is not distinct from coalesce(v_roll, v_existing.roll_no)
      and v_existing.phone is not distinct from coalesce(v_phone, v_existing.phone)
      and not exists (select 1 from unnest(v_batch_ids) b
                       where not exists (select 1 from public.batch_members m
                                          where m.batch_id = b and m.person_id = v_existing.id)) then
      v_action := 'unchanged';
    else
      v_action := 'update';
    end if;

    if v_action <> 'error' then
      v_counts := jsonb_set(v_counts, array[v_action], to_jsonb((v_counts ->> v_action)::int + 1));
      v_plan := v_plan || jsonb_build_array(jsonb_build_object(
        'action', v_action, 'person_id', v_existing.id, 'email', v_email, 'full_name', v_name,
        'roll_no', v_roll, 'phone', v_phone, 'role', v_role, 'batch_ids', to_jsonb(v_batch_ids)));
    end if;
    v_report := v_report || jsonb_build_array(jsonb_build_object(
      'row', v_i, 'email', nullif(v_email, ''), 'action', v_action, 'errors', to_jsonb(v_errors)));
    v_existing := null;
  end loop;

  if p_dry_run or v_error_rows > 0 then
    return jsonb_build_object(
      'committed', false, 'dry_run', p_dry_run,
      'summary', v_counts || jsonb_build_object('total', v_total, 'errors', v_error_rows),
      'rows', v_report, 'server_now', now());
  end if;

  perform set_config('ace.audit_members_in_rpc', 'on', true);
  for v_item in select value from jsonb_array_elements(v_plan) loop
    if v_item ->> 'action' = 'unchanged' then continue; end if;
    if v_item ->> 'action' = 'create' then
      insert into public.people (email, full_name, roll_no, phone, role, status, created_by)
      values (v_item ->> 'email', v_item ->> 'full_name', v_item ->> 'roll_no', v_item ->> 'phone',
              (v_item ->> 'role')::public.app_role, 'active', v_me)
      returning id into v_person_id;
    else
      v_person_id := (v_item ->> 'person_id')::uuid;
      update public.people
         set full_name = v_item ->> 'full_name',
             roll_no = coalesce(v_item ->> 'roll_no', roll_no),
             phone = coalesce(v_item ->> 'phone', phone)
       where id = v_person_id;
    end if;
    insert into public.batch_members (batch_id, person_id)
    select b::uuid, v_person_id from jsonb_array_elements_text(v_item -> 'batch_ids') b
    on conflict do nothing;
  end loop;
  perform set_config('ace.audit_members_in_rpc', 'off', true);

  if (v_counts ->> 'create')::int + (v_counts ->> 'update')::int > 0 then
    perform private.audit(v_me, 'PEOPLE_UPSERTED', 'people', null, v_counts || jsonb_build_object('total', v_total));
  end if;

  return jsonb_build_object(
    'committed', true, 'dry_run', false,
    'summary', v_counts || jsonb_build_object('total', v_total, 'errors', 0),
    'rows', v_report, 'server_now', now());
end $$;

grant execute on function
  public.admin_approve(uuid, public.app_role, uuid[]),
  public.admin_reject(uuid, text),
  public.admin_set_role(uuid, public.app_role),
  public.admin_set_status(uuid, public.person_status, text),
  public.admin_anonymise(uuid),
  public.admin_upsert_people(jsonb, boolean)
to authenticated;
