-- Phase 1: identity helpers, error helper, row-level security and grants (PLAN §6, TEST-PLAN §3).
--
-- Every policy goes through the private.* helpers, which only recognise ACTIVE people. A pending or
-- disabled person therefore matches nothing, on every query, even while their JWT is still valid.

-- The API roles may call the helpers (policies run as the caller) but never see tables in private.
-- `private` is not in the API's exposed schemas, so nothing here is reachable over HTTP.
grant usage on schema private to authenticated;

-- Raise a coded error. The message is the code the UI maps to a friendly sentence (TEST-PLAN UI-04).
create function private.fail(code text, detail text default null) returns void
language plpgsql set search_path = '' as $$
begin
  raise exception using errcode = 'P0001', message = code, detail = coalesce(detail, '');
end $$;

-- The caller's people row, whatever its status (null when signed out or unknown).
create function private.current_person() returns public.people
language sql stable security definer set search_path = '' as $$
  select p.* from public.people p where p.auth_user_id = (select auth.uid());
$$;

-- The caller's person id if they are ACTIVE, else null.
create function private.me() returns uuid
language sql stable security definer set search_path = '' as $$
  select p.id from public.people p
   where p.auth_user_id = (select auth.uid()) and p.status = 'active';
$$;

create function private.my_role() returns public.app_role
language sql stable security definer set search_path = '' as $$
  select p.role from public.people p
   where p.auth_user_id = (select auth.uid()) and p.status = 'active';
$$;

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select private.my_role()) = 'admin', false);
$$;

create function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select private.my_role()) in ('admin', 'teacher'), false);
$$;

-- Batches the active caller belongs to.
create function private.my_batch_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select bm.batch_id from public.batch_members bm where bm.person_id = (select private.me());
$$;

-- True when the caller (active) and the given person share at least one batch.
create function private.shares_batch(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.batch_members bm
     where bm.person_id = other and bm.batch_id in (select private.my_batch_ids())
  );
$$;

-- For RPCs: the active caller's id, or NOT_ACTIVE. Then FORBIDDEN unless they are an admin.
create function private.require_active() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_id uuid := private.me();
begin
  if v_id is null then perform private.fail('NOT_ACTIVE'); end if;
  return v_id;
end $$;

create function private.require_admin() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_id uuid := private.require_active();
begin
  if not private.is_admin() then perform private.fail('FORBIDDEN'); end if;
  return v_id;
end $$;

create function private.audit(p_actor uuid, p_action text, p_entity text, p_entity_id uuid, p_details jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor, p_action, p_entity, p_entity_id, coalesce(p_details, '{}'::jsonb));
$$;

grant execute on function
  private.me(), private.my_role(), private.is_admin(), private.is_staff(),
  private.my_batch_ids(), private.shares_batch(uuid)
to authenticated;

-- ---------------------------------------------------------------- people
-- Reads only. Every write goes through an RPC (ADM-04: no one has UPDATE on people).
grant select on public.people to authenticated;

create policy people_select_self on public.people for select to authenticated
  using (auth_user_id = (select auth.uid()) and status <> 'disabled');
create policy people_select_admin on public.people for select to authenticated
  using ((select private.is_admin()));
create policy people_select_teacher_batchmates on public.people for select to authenticated
  using ((select private.is_staff()) and private.shares_batch(id));

-- ---------------------------------------------------------------- taxonomy and batches
-- Staff read everything (archived rows are hidden by the pickers, not here). Admins write directly;
-- a trigger audits each change. No DELETE: archive instead.
grant select on public.exam_categories, public.batches, public.subjects, public.topics to authenticated;
grant insert (name, short_name, vertical, position, archived_at),
      update (name, short_name, vertical, position, archived_at) on public.exam_categories to authenticated;
grant insert (name, category_id, starts_on, ends_on, archived_at),
      update (name, category_id, starts_on, ends_on, archived_at) on public.batches to authenticated;
grant insert (name, archived_at), update (name, archived_at) on public.subjects to authenticated;
grant insert (subject_id, name, archived_at), update (name, archived_at) on public.topics to authenticated;

create policy exam_categories_select_staff on public.exam_categories for select to authenticated using ((select private.is_staff()));
create policy exam_categories_insert_admin on public.exam_categories for insert to authenticated with check ((select private.is_admin()));
create policy exam_categories_update_admin on public.exam_categories for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy batches_select_staff on public.batches for select to authenticated using ((select private.is_staff()));
create policy batches_insert_admin on public.batches for insert to authenticated with check ((select private.is_admin()));
create policy batches_update_admin on public.batches for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy subjects_select_staff on public.subjects for select to authenticated using ((select private.is_staff()));
create policy subjects_insert_admin on public.subjects for insert to authenticated with check ((select private.is_admin()));
create policy subjects_update_admin on public.subjects for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy topics_select_staff on public.topics for select to authenticated using ((select private.is_staff()));
create policy topics_insert_admin on public.topics for insert to authenticated with check ((select private.is_admin()));
create policy topics_update_admin on public.topics for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- ---------------------------------------------------------------- batch members
grant select, delete on public.batch_members to authenticated;
grant insert (batch_id, person_id) on public.batch_members to authenticated;

create policy batch_members_select_admin on public.batch_members for select to authenticated
  using ((select private.is_admin()));
create policy batch_members_select_teacher on public.batch_members for select to authenticated
  using ((select private.is_staff()) and batch_id in (select private.my_batch_ids()));
create policy batch_members_insert_admin on public.batch_members for insert to authenticated
  with check ((select private.is_admin()));
create policy batch_members_delete_admin on public.batch_members for delete to authenticated
  using ((select private.is_admin()));

-- ---------------------------------------------------------------- audit log
grant select on public.audit_log to authenticated;
create policy audit_log_select_admin on public.audit_log for select to authenticated using ((select private.is_admin()));

-- Audits direct admin writes on taxonomy, batches and members: one row per change (ADM-10).
create function private.audit_row_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_row jsonb := to_jsonb(coalesce(new, old));
  v_entity_id uuid := coalesce((v_row ->> 'id')::uuid, (v_row ->> 'batch_id')::uuid);
  v_action text;
  v_details jsonb;
begin
  v_action := upper(tg_table_name) || '_' || case
    when tg_op = 'UPDATE' and old.archived_at is null and new.archived_at is not null then 'ARCHIVED'
    when tg_op = 'UPDATE' and old.archived_at is not null and new.archived_at is null then 'RESTORED'
    when tg_op = 'INSERT' then 'CREATED'
    when tg_op = 'DELETE' then 'DELETED'
    else 'UPDATED' end;
  v_details := case tg_op
    when 'UPDATE' then jsonb_build_object('before', to_jsonb(old) - 'updated_at', 'after', to_jsonb(new) - 'updated_at')
    else v_row - 'created_at' - 'updated_at' end;
  perform private.audit(private.me(), v_action, tg_table_name, v_entity_id, v_details);
  return null;
end $$;

-- batch_members has no archived_at, so it gets its own trigger. Admin RPCs that add members as part of a
-- bigger change (approve, CSV upsert) write one summary audit row and switch this one off for that statement.
create function private.audit_member_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_row public.batch_members := coalesce(new, old);
begin
  if current_setting('ace.audit_members_in_rpc', true) = 'on' then
    return null;
  end if;
  perform private.audit(
    private.me(),
    case tg_op when 'INSERT' then 'BATCH_MEMBER_ADDED' else 'BATCH_MEMBER_REMOVED' end,
    'batches', v_row.batch_id, jsonb_build_object('person_id', v_row.person_id));
  return null;
end $$;

create trigger exam_categories_audit after insert or update on public.exam_categories
  for each row execute function private.audit_row_change();
create trigger batches_audit after insert or update on public.batches
  for each row execute function private.audit_row_change();
create trigger subjects_audit after insert or update on public.subjects
  for each row execute function private.audit_row_change();
create trigger topics_audit after insert or update on public.topics
  for each row execute function private.audit_row_change();
create trigger batch_members_audit after insert or delete on public.batch_members
  for each row execute function private.audit_member_change();
