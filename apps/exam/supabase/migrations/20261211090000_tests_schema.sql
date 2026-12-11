-- Phase 3: tests, sections, items, assignments and per-person overrides (PLAN §5, §8.5; TEST-PLAN TST).
--
-- Writes go only through the RPCs in the next migration. The publish lock does not rely on them, though:
-- triggers refuse any change to the items, sections or assignment removals of a non-draft test, whoever
-- asks (TST-02), and refuse changes to a published test's marking and timing columns.

create type public.test_status as enum ('draft', 'published', 'archived');
create type public.test_mode as enum ('exam', 'practice');
create type public.evaluation_mode as enum ('teacher', 'instant');
create type public.item_status as enum ('active', 'dropped', 'bonus');

create table public.tests (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 200),
  description text check (length(description) <= 2000),
  instructions text check (length(instructions) <= 10000),
  owner_id uuid not null references public.people (id) on delete restrict,
  category_id uuid references public.exam_categories (id) on delete restrict,
  status public.test_status not null default 'draft',
  mode public.test_mode not null default 'exam',
  duration_minutes int check (duration_minutes between 1 and 1440),          -- null = untimed (practice only)
  opens_at timestamptz,
  closes_at timestamptz,                                                     -- null = open-ended (practice only)
  late_entry_minutes int check (late_entry_minutes between 0 and 1440),     -- null = no cutoff
  max_attempts int default 1 check (max_attempts between 1 and 100),        -- null = unlimited (practice only)
  shuffle_questions boolean not null default false,
  shuffle_options boolean not null default true,
  marking_preset text not null default 'none' check (marking_preset in ('neet', 'ssc', 'gate', 'tnpsc', 'none', 'custom')),
  default_marks numeric(7, 3) not null default 1 check (default_marks > 0 and default_marks <= 1000),
  default_negative numeric(7, 3) not null default 0 check (default_negative >= 0 and default_negative <= 1000),
  answer_not_known_option boolean not null default false,
  blank_penalty numeric(7, 3) not null default 0 check (blank_penalty >= 0 and blank_penalty <= 1000),
  evaluation_mode public.evaluation_mode not null default 'teacher',
  evaluated_at timestamptz,
  evaluated_by uuid references public.people (id) on delete restrict,
  evaluation_runs int not null default 0,
  results_released_at timestamptz,
  solutions_visible boolean not null default true,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (mode = 'practice' or max_attempts is not null),
  check (mode = 'exam' or evaluation_mode = 'instant')                       -- practice forces instant marking
);
create index tests_owner_idx on public.tests (owner_id);
create index tests_status_idx on public.tests (status, opens_at);

create table public.test_sections (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references public.tests (id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 120),
  position int not null check (position >= 1),
  instructions text check (length(instructions) <= 2000),
  unique (test_id, position),
  unique (id, test_id)
);

-- An item pins one version of one question; (version, question) must agree, and the section must belong to the test.
alter table public.question_versions add constraint question_versions_id_question_key unique (id, question_id);

create table public.test_items (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references public.tests (id) on delete cascade,
  section_id uuid not null,
  position int not null check (position >= 1),
  question_id uuid not null references public.questions (id) on delete restrict,
  question_version_id uuid not null,
  marks numeric(7, 3) check (marks > 0 and marks <= 1000),                  -- null in a draft = the test default
  negative_marks numeric(7, 3) check (negative_marks >= 0 and negative_marks <= 1000),
  status public.item_status not null default 'active',
  foreign key (section_id, test_id) references public.test_sections (id, test_id) on delete cascade,
  foreign key (question_version_id, question_id) references public.question_versions (id, question_id) on delete restrict,
  unique (test_id, question_id),
  unique (test_id, question_version_id),
  unique (section_id, position)
);
create index test_items_version_idx on public.test_items (question_version_id);
create index test_items_question_idx on public.test_items (question_id);

create table public.test_assignments (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references public.tests (id) on delete cascade,
  batch_id uuid references public.batches (id) on delete restrict,
  person_id uuid references public.people (id) on delete restrict,
  created_by uuid references public.people (id) on delete restrict,
  created_at timestamptz not null default now(),
  check (num_nonnulls(batch_id, person_id) = 1),
  unique (test_id, batch_id),
  unique (test_id, person_id)
);
create index test_assignments_batch_idx on public.test_assignments (batch_id);
create index test_assignments_person_idx on public.test_assignments (person_id);

-- One student's exceptions: their own window, extra minutes and extra attempts (TST-10).
create table public.test_person_overrides (
  test_id uuid not null references public.tests (id) on delete cascade,
  person_id uuid not null references public.people (id) on delete restrict,
  opens_at timestamptz,
  closes_at timestamptz,
  extra_minutes int not null default 0 check (extra_minutes between 0 and 1440),
  extra_attempts int not null default 0 check (extra_attempts between 0 and 20),
  reason text not null check (length(btrim(reason)) between 1 and 300),
  changed_by uuid references public.people (id) on delete restrict,
  changed_at timestamptz not null default now(),
  primary key (test_id, person_id),
  check (opens_at is null or closes_at is null or closes_at > opens_at)
);

create trigger tests_updated_at before update on public.tests
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------- the publish lock (TST-02, TST-03)
-- Items and sections change only while their test is a draft. Assignments may be ADDED to a published test
-- but never removed or edited. When the parent row is gone (a draft being deleted, cascading), allow it:
-- deleting the test itself is guarded below.
create function private.test_parts_locked() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_test uuid := case when tg_op = 'DELETE' then old.test_id else new.test_id end;
  v_status public.test_status;
begin
  if tg_op = 'UPDATE' and new.test_id <> old.test_id then
    raise exception using errcode = 'P0001', message = 'TEST_LOCKED', detail = 'test_id';
  end if;
  select t.status into v_status from public.tests t where t.id = v_test;
  if v_status is not null and v_status <> 'draft'
     and not (tg_table_name = 'test_assignments' and tg_op = 'INSERT') then
    raise exception using errcode = 'P0001', message = 'TEST_LOCKED', detail = tg_table_name;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

create function private.test_parts_no_truncate() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception using errcode = 'P0001', message = 'TEST_LOCKED', detail = tg_table_name;
end $$;

create trigger test_sections_locked before insert or update or delete on public.test_sections
  for each row execute function private.test_parts_locked();
create trigger test_items_locked before insert or update or delete on public.test_items
  for each row execute function private.test_parts_locked();
create trigger test_assignments_locked before insert or update or delete on public.test_assignments
  for each row execute function private.test_parts_locked();
create trigger test_sections_no_truncate before truncate on public.test_sections
  for each statement execute function private.test_parts_no_truncate();
create trigger test_items_no_truncate before truncate on public.test_items
  for each statement execute function private.test_parts_no_truncate();
create trigger test_assignments_no_truncate before truncate on public.test_assignments
  for each statement execute function private.test_parts_no_truncate();

-- A published or archived test keeps its marking, timing and paper settings. Only the closing time, the texts,
-- the evaluation fields and the status may change, and it never goes back to draft (unless it was archived
-- before ever being published). Only drafts can be deleted.
create function private.test_row_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.status <> 'draft' then
      raise exception using errcode = 'P0001', message = 'TEST_LOCKED', detail = 'delete';
    end if;
    return old;
  end if;
  if old.status = 'draft' then return new; end if;
  if new.status = 'draft' and old.published_at is not null then
    raise exception using errcode = 'P0001', message = 'TEST_LOCKED', detail = 'status';
  end if;
  if (old.owner_id, old.category_id, old.mode, old.duration_minutes, old.opens_at, old.late_entry_minutes, old.max_attempts,
      old.shuffle_questions, old.shuffle_options, old.marking_preset, old.default_marks, old.default_negative,
      old.answer_not_known_option, old.blank_penalty, old.published_at)
     is distinct from
     (new.owner_id, new.category_id, new.mode, new.duration_minutes, new.opens_at, new.late_entry_minutes, new.max_attempts,
      new.shuffle_questions, new.shuffle_options, new.marking_preset, new.default_marks, new.default_negative,
      new.answer_not_known_option, new.blank_penalty, new.published_at) then
    raise exception using errcode = 'P0001', message = 'TEST_LOCKED', detail = 'tests';
  end if;
  return new;
end $$;

create trigger tests_guard before update or delete on public.tests
  for each row execute function private.test_row_guard();

-- ---------------------------------------------------------------- helpers
-- Phase 2's seam: a version is "in use" once a non-draft test pins it, so editing it writes version n+1 and the
-- test keeps n (QB-04). Drafts always follow the question's latest version; publishing re-pins and freezes it.
-- Phase 4 adds attempts here.
create or replace function private.version_in_use(p_version_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.test_items ti join public.tests t on t.id = ti.test_id
     where ti.question_version_id = p_version_id and t.status <> 'draft');
$$;

-- Phase 4 redefines this when attempts exist (evaluation mode is locked once anyone has started).
create function private.test_has_attempts(p_test_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select false;
$$;

-- A teacher "teaches" a test when one of their batches is assigned to it (PLAN §6.2).
create function private.teaches_test(p_test_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select private.is_staff()) and exists (
    select 1 from public.test_assignments a
     where a.test_id = p_test_id and a.batch_id in (select private.my_batch_ids()));
$$;

-- Staff may read a test they own or teach; admins read every test.
create function private.can_read_test(p_test_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select private.is_admin())
      or exists (select 1 from public.tests t where t.id = p_test_id and t.owner_id = (select private.me())
                    and (select private.is_staff()))
      or private.teaches_test(p_test_id);
$$;

-- True when the person is assigned to the test directly or through one of their batches.
create function private.is_assigned(p_test_id uuid, p_person_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.test_assignments a
     where a.test_id = p_test_id
       and (a.person_id = p_person_id
            or a.batch_id in (select bm.batch_id from public.batch_members bm where bm.person_id = p_person_id)));
$$;

-- The window, extra time and attempt allowance that apply to one person (PLAN §5 derived rules, TST-10).
create function private.effective_window(p_test_id uuid, p_person_id uuid)
returns table (opens_at timestamptz, closes_at timestamptz, extra_minutes int, max_attempts int)
language sql stable security definer set search_path = '' as $$
  select coalesce(o.opens_at, t.opens_at), coalesce(o.closes_at, t.closes_at), coalesce(o.extra_minutes, 0),
         case when t.max_attempts is null then null else t.max_attempts + coalesce(o.extra_attempts, 0) end
    from public.tests t
    left join public.test_person_overrides o on o.test_id = t.id and o.person_id = p_person_id
   where t.id = p_test_id;
$$;

grant execute on function private.teaches_test(uuid), private.can_read_test(uuid) to authenticated;

-- ---------------------------------------------------------------- RLS: staff read what they own or teach; nobody writes directly
alter table public.tests enable row level security;
alter table public.test_sections enable row level security;
alter table public.test_items enable row level security;
alter table public.test_assignments enable row level security;
alter table public.test_person_overrides enable row level security;

grant select on public.tests, public.test_sections, public.test_items, public.test_assignments,
  public.test_person_overrides to authenticated;

create policy tests_select_staff on public.tests for select to authenticated
  using ((select private.is_staff()) and private.can_read_test(id));
create policy test_sections_select_staff on public.test_sections for select to authenticated
  using ((select private.is_staff()) and private.can_read_test(test_id));
create policy test_items_select_staff on public.test_items for select to authenticated
  using ((select private.is_staff()) and private.can_read_test(test_id));
create policy test_assignments_select_staff on public.test_assignments for select to authenticated
  using ((select private.is_staff()) and private.can_read_test(test_id));
create policy test_person_overrides_select_staff on public.test_person_overrides for select to authenticated
  using ((select private.is_staff()) and private.can_read_test(test_id));
