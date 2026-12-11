-- Phase 1: identity and taxonomy tables (PLAN §5). Policies, helpers and RPCs follow in later migrations.
-- Every table: RLS on, no grants unless written here (baseline_deny_by_default).

create extension if not exists citext with schema extensions;

create type public.app_role as enum ('admin', 'teacher', 'student');
create type public.person_status as enum ('pending', 'active', 'disabled');

-- Shared trigger: keep updated_at current on every UPDATE.
create function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- People: one row per human. Pre-registered people have auth_user_id null until their first Google login.
create table public.people (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users (id) on delete set null,
  email extensions.citext not null unique check (length(email) between 3 and 254 and email::text = btrim(email::text)),
  full_name text not null check (length(btrim(full_name)) between 1 and 120),
  phone text check (phone ~ '^[0-9+() -]{6,20}$'),
  roll_no text unique check (length(btrim(roll_no)) between 1 and 40),
  role public.app_role not null default 'student',
  status public.person_status not null default 'pending',
  status_reason text check (length(status_reason) <= 300),
  preferred_language text not null default 'en' check (preferred_language in ('en', 'ta')),
  created_by uuid references public.people (id) on delete set null,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index people_status_role_idx on public.people (status, role);

-- Exam categories: which exam a student prepares for. vertical 4 = government exams, 5 = NEET/GATE and similar.
create table public.exam_categories (
  id uuid primary key default gen_random_uuid(),
  name extensions.citext not null unique check (length(btrim(name)) between 1 and 80),
  short_name text check (length(short_name) between 1 and 20),
  vertical smallint not null check (vertical in (4, 5)),
  position int not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.batches (
  id uuid primary key default gen_random_uuid(),
  name extensions.citext not null unique check (length(btrim(name)) between 1 and 80),
  category_id uuid references public.exam_categories (id) on delete restrict,
  starts_on date,
  ends_on date,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);

-- Teachers and students of a batch.
create table public.batch_members (
  batch_id uuid not null references public.batches (id) on delete cascade,
  person_id uuid not null references public.people (id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (batch_id, person_id)
);
create index batch_members_person_idx on public.batch_members (person_id);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  name extensions.citext not null unique check (length(btrim(name)) between 1 and 80),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.topics (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects (id) on delete restrict,
  name extensions.citext not null check (length(btrim(name)) between 1 and 80),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (subject_id, name)
);

-- Append-only record of staff actions. Details hold ids and counts, not personal data (DPDP, PLAN §6.13).
create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.people (id) on delete restrict,
  action text not null check (action ~ '^[A-Z][A-Z0-9_]{1,63}$'),
  entity text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  at timestamptz not null default now()
);
create index audit_log_at_idx on public.audit_log (at desc);
create index audit_log_actor_idx on public.audit_log (actor_id, at desc);
create index audit_log_entity_idx on public.audit_log (entity, entity_id);

create function private.audit_log_is_append_only() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'AUDIT_APPEND_ONLY' using errcode = 'P0001';
end $$;

create trigger audit_log_no_update_delete
  before update or delete on public.audit_log
  for each row execute function private.audit_log_is_append_only();
create trigger audit_log_no_truncate
  before truncate on public.audit_log
  for each statement execute function private.audit_log_is_append_only();

-- updated_at triggers
create trigger people_updated_at before update on public.people
  for each row execute function private.set_updated_at();
create trigger exam_categories_updated_at before update on public.exam_categories
  for each row execute function private.set_updated_at();
create trigger batches_updated_at before update on public.batches
  for each row execute function private.set_updated_at();
create trigger subjects_updated_at before update on public.subjects
  for each row execute function private.set_updated_at();
create trigger topics_updated_at before update on public.topics
  for each row execute function private.set_updated_at();

alter table public.people enable row level security;
alter table public.exam_categories enable row level security;
alter table public.batches enable row level security;
alter table public.batch_members enable row level security;
alter table public.subjects enable row level security;
alter table public.topics enable row level security;
alter table public.audit_log enable row level security;
