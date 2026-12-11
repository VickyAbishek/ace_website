-- Fix: citext comparisons under search_path = '' (found while building Phase 2).
--
-- Our functions run with search_path = '', where citext's case-insensitive "=" operator is not visible:
-- `name = 'x'::extensions.citext` silently falls back to text "=" and compares case-sensitively.
-- 1. Emails are now always stored in lower case, so every email lookup (sign-in linking, CSV upsert,
--    the first-admin SQL in the runbook) is exact and correct.
-- 2. The CSV upsert matches batch names case-insensitively, as the import screen promises.

create function private.lowercase_email() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.email := lower(btrim(new.email::text));
  return new;
end $$;

create trigger people_lowercase_email before insert or update of email on public.people
  for each row execute function private.lowercase_email();

update public.people set email = lower(email::text) where email::text <> lower(email::text);

create or replace function public.admin_upsert_people(p_rows jsonb, p_dry_run boolean default true)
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
      left join public.batches b on lower(b.name::text) = lower(n) and b.archived_at is null;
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
