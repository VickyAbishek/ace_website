-- Phase 2: question bank tables (PLAN §5, §8.3). RPCs follow in the next migrations.
--
-- A question is a stable identity (owner, type, syllabus); its text, options and media live in immutable
-- versions. Answer keys live only in private.question_keys, which no API role can read.

create extension if not exists pg_trgm with schema extensions;

create type public.question_type as enum ('single', 'multiple', 'numeric');

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity unique,          -- shown as "Q-1042"
  type public.question_type not null,
  subject_id uuid not null references public.subjects (id) on delete restrict,
  topic_id uuid references public.topics (id) on delete restrict,
  difficulty smallint check (difficulty between 1 and 5),
  tags text[] not null default '{}' check (cardinality(tags) <= 20),
  source text check (length(source) <= 200),
  owner_id uuid not null references public.people (id) on delete restrict,
  current_version_id uuid,
  content_hash text,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index questions_subject_idx on public.questions (subject_id, topic_id);
create index questions_owner_idx on public.questions (owner_id);
create index questions_hash_idx on public.questions (content_hash) where archived_at is null;

-- options: [{"id": "k7Qp2xZa", "text": "…", "text_ta": "…" | null}], 2–6 for single/multiple, [] for numeric.
create table public.question_versions (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions (id) on delete restrict,
  version_no int not null check (version_no >= 1),
  stem text not null check (length(btrim(stem)) between 1 and 10000),
  stem_ta text check (length(stem_ta) <= 10000),
  options jsonb not null default '[]'::jsonb check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) <= 6),
  explanation text check (length(explanation) <= 10000),
  explanation_ta text check (length(explanation_ta) <= 10000),
  media text[] not null default '{}' check (cardinality(media) <= 10),
  fixed_option_order boolean not null default false,
  created_by uuid references public.people (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (question_id, version_no)
);
create index question_versions_stem_trgm on public.question_versions using gin (stem extensions.gin_trgm_ops);
create index question_versions_stem_ta_trgm on public.question_versions using gin (stem_ta extensions.gin_trgm_ops);

alter table public.questions
  add constraint questions_current_version_fk foreign key (current_version_id)
  references public.question_versions (id) on delete restrict deferrable initially deferred;

-- One question can serve several exams (QB-14).
create table public.question_categories (
  question_id uuid not null references public.questions (id) on delete cascade,
  category_id uuid not null references public.exam_categories (id) on delete restrict,
  primary key (question_id, category_id)
);
create index question_categories_category_idx on public.question_categories (category_id);

-- The answer key. Never exposed: no grants, not in the API schemas.
create table private.question_keys (
  version_id uuid primary key references public.question_versions (id) on delete restrict,
  correct_option_ids text[],
  numeric_min numeric,
  numeric_max numeric,
  check (
    (correct_option_ids is not null and cardinality(correct_option_ids) >= 1 and numeric_min is null and numeric_max is null)
    or (correct_option_ids is null and numeric_min is not null and numeric_max is not null and numeric_min <= numeric_max)
  )
);

create table public.import_jobs (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('questions')),
  filename text check (length(filename) <= 255),
  created_by uuid not null references public.people (id) on delete restrict,
  rows_total int not null default 0,
  rows_ok int not null default 0,
  rows_failed int not null default 0,
  rows_skipped int not null default 0,
  report jsonb not null default '{}'::jsonb,
  committed boolean not null default false,
  created_at timestamptz not null default now()
);

create trigger questions_updated_at before update on public.questions
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------- version immutability (QB-03, QB-05)
-- True when any test (Phase 3) or attempt (Phase 4) uses this version. Those phases redefine it.
create function private.version_in_use(p_version_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select false;
$$;

-- Versions never change, with one exception: the question RPC may replace an UNUSED draft in place
-- (so editing a question nobody has used yet doesn't pile up versions). It switches this on for one
-- statement; the API roles cannot set it, and nobody has UPDATE or DELETE grants anyway.
create function private.version_is_immutable() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE'
     and current_setting('ace.replace_draft_version', true) = old.id::text
     and not private.version_in_use(old.id)
     and new.id = old.id and new.question_id = old.question_id and new.version_no = old.version_no then
    return new;
  end if;
  raise exception using errcode = 'P0001', message = 'VERSION_IMMUTABLE';
end $$;

create trigger question_versions_immutable
  before update or delete on public.question_versions
  for each row execute function private.version_is_immutable();
create trigger question_versions_no_truncate
  before truncate on public.question_versions
  for each statement execute function private.version_is_immutable();

-- ---------------------------------------------------------------- RLS: staff read, nobody writes directly
alter table public.questions enable row level security;
alter table public.question_versions enable row level security;
alter table public.question_categories enable row level security;
alter table public.import_jobs enable row level security;
alter table private.question_keys enable row level security;

grant select on public.questions, public.question_versions, public.question_categories, public.import_jobs to authenticated;

create policy questions_select_staff on public.questions for select to authenticated using ((select private.is_staff()));
create policy question_versions_select_staff on public.question_versions for select to authenticated using ((select private.is_staff()));
create policy question_categories_select_staff on public.question_categories for select to authenticated using ((select private.is_staff()));
create policy import_jobs_select_own on public.import_jobs for select to authenticated
  using ((select private.is_admin()) or (created_by = (select private.me()) and (select private.is_staff())));
