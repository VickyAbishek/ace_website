-- Phase 4: attempts, answers and events (PLAN §5, §7; TEST-PLAN ATT).
--
-- Students never touch these tables directly: every read and write goes through the student RPCs in the
-- next migration, which check ownership, the session nonce and the server clock. Staff may read the
-- attempts of tests they own or teach. Nothing is graded here: score columns stay null until Phase 5.

create type public.attempt_status as enum ('in_progress', 'submitted', 'auto_submitted');

create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references public.tests (id) on delete restrict,
  person_id uuid not null references public.people (id) on delete restrict,
  attempt_no int not null check (attempt_no >= 1),
  status public.attempt_status not null default 'in_progress',
  source text not null default 'online' check (source in ('online')),
  started_at timestamptz not null default now(),
  deadline_at timestamptz,                 -- null = untimed practice with no closing time
  submitted_at timestamptz,
  session_nonce uuid not null default gen_random_uuid(),
  item_order uuid[] not null,              -- test_items.id in the order this student sees them
  option_order jsonb not null default '{}'::jsonb,   -- { "<item id>": ["<option id>", …] }
  score numeric(9, 3),
  max_score numeric(9, 3),
  n_correct int,
  n_wrong int,
  n_unanswered int,
  graded_at timestamptz,
  unique (test_id, person_id, attempt_no),
  unique (id, test_id),
  check ((status = 'in_progress') = (submitted_at is null))
);
-- One live attempt per student per test (ATT-03).
create unique index attempts_one_in_progress on public.attempts (test_id, person_id) where status = 'in_progress';
create index attempts_person_idx on public.attempts (person_id);
-- finalize_expired scans only live attempts.
create index attempts_live_deadline_idx on public.attempts (deadline_at) where status = 'in_progress';

create table public.attempt_answers (
  attempt_id uuid not null references public.attempts (id) on delete restrict,
  test_item_id uuid not null references public.test_items (id) on delete restrict,
  selected_option_ids text[],
  numeric_value numeric,
  not_known boolean not null default false,
  marked_for_review boolean not null default false,
  time_spent_ms int not null default 0 check (time_spent_ms between 0 and 86400000),
  saved_at timestamptz not null default now(),
  is_correct boolean,
  marks_awarded numeric(9, 3),
  primary key (attempt_id, test_item_id),
  check (not (not_known and (coalesce(cardinality(selected_option_ids), 0) > 0 or numeric_value is not null)))
);
create index attempt_answers_item_idx on public.attempt_answers (test_item_id);

create table public.attempt_events (
  id bigint generated always as identity primary key,
  attempt_id uuid not null references public.attempts (id) on delete restrict,
  kind text not null check (kind in ('focus_lost', 'fullscreen_exit', 'resume', 'session_replaced', 'copy_blocked', 'offline', 'online')),
  at timestamptz not null default now(),
  meta jsonb not null default '{}'::jsonb check (pg_column_size(meta) <= 1024)
);
create index attempt_events_attempt_idx on public.attempt_events (attempt_id, at);

-- ---------------------------------------------------------------- read access (PLAN §6.4)
alter table public.attempts enable row level security;
alter table public.attempt_answers enable row level security;
alter table public.attempt_events enable row level security;
grant select on public.attempts, public.attempt_answers, public.attempt_events to authenticated;

create policy attempts_select_staff on public.attempts for select to authenticated
  using ((select private.is_admin()) or private.can_read_test(test_id));
create policy attempt_answers_select_staff on public.attempt_answers for select to authenticated
  using (exists (select 1 from public.attempts a where a.id = attempt_id
                  and ((select private.is_admin()) or private.can_read_test(a.test_id))));
create policy attempt_events_select_staff on public.attempt_events for select to authenticated
  using (exists (select 1 from public.attempts a where a.id = attempt_id
                  and ((select private.is_admin()) or private.can_read_test(a.test_id))));

-- ---------------------------------------------------------------- seams from earlier phases
-- Phase 3 left this false: evaluation mode locks, and so on, once anyone has started.
create or replace function private.test_has_attempts(p_test_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.attempts a where a.test_id = p_test_id);
$$;

-- Students see an image only while it belongs to a question in their own live attempt (PLAN §6.10).
-- Phase 5 adds "after solutions are visible".
create or replace function private.can_view_media(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_staff() or exists (
    select 1
      from public.attempts a
      join public.test_items i on i.test_id = a.test_id
      join public.question_versions v on v.id = i.question_version_id
     where a.person_id = (select private.me())
       and a.status = 'in_progress'
       and p_name = any (v.media));
$$;

-- ---------------------------------------------------------------- closing expired attempts (ATT-10, ATT-11)
-- Answers are accepted until the deadline plus this grace, for network latency (PLAN §6.8).
create function private.save_grace() returns interval
language sql immutable set search_path = '' as $$ select interval '30 seconds' $$;

-- Close every live attempt whose deadline and grace have passed. Run each minute by pg_cron and
-- lazily by the student RPCs, so a stopped cron never leaves an attempt open (PLAN §10).
create function private.finalize_expired() returns int
language sql security definer set search_path = '' as $$
  with closed as (
    update public.attempts
       set status = 'auto_submitted', submitted_at = now()
     where status = 'in_progress' and deadline_at is not null and deadline_at + private.save_grace() < now()
    returning 1)
  select count(*)::int from closed;
$$;

create extension if not exists pg_cron;
select cron.schedule('finalize-expired-attempts', '* * * * *', 'select private.finalize_expired()');
