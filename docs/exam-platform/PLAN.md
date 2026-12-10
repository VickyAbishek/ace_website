# Exam platform: implementation plan

> **For the implementing agent.** Work phase by phase (§9). Each phase ends with green `pnpm check`, ticked boxes in
> `docs/ROADMAP.md` and one commit per logical step. Test cases are in `TEST-PLAN.md`; implement the tests for a phase **in that
> phase**, not at the end. UI must follow `mockup.html` (approved in Gate 0). If something here is ambiguous, use the default
> in §12, log it in the ROADMAP deviations log and carry on. Do not stop to ask unless you are blocked.

## 1. Goal and scope

An internal web app where **admins** manage people, **teachers** build question banks and tests, and **students** take assigned
tests and see their results. It must be safe against curious or hostile students, work on cheap phones over poor networks, and
keep running costs near zero.

**In v1:** Google sign-in · roles and approval · batches · question bank (single-correct, multi-correct, numeric) with maths,
images and **bilingual English/Tamil content with a language switch for students** · CSV/XLSX import · test builder with sections, marking schemes, schedule and assignment · timed test taking with
autosave and resume · **teacher-triggered evaluation** (default) or instant evaluation (optional per test) · answer-key correction and
re-evaluation · result release · statistics (test, item, student, batch) and CSV export · audit log.
**Non-negotiable:** answer keys and evaluation logic never reach a student's device. Nothing a student can inspect, call or replay reveals
or checks a correct answer before results are released (§6.14).

**Dropped from scope:** importing students' responses from paper tests (students always answer online). Teachers author questions,
answer keys included, in Excel and import them (§8.4).
**Not in v1 (design the schema so they can be added later):** importing results of paper tests scanned by an OMR vendor
(the institute has A–E OMR sheet templates; keep `attempts.source` so a vendor CSV import can be added later) · descriptive/subjective answers and manual grading · per-section timers ·
partial marking for multi-correct · side-by-side (both languages at once) papers · notifications by email or WhatsApp · payments · proctoring by webcam · native apps.

## 2. Roles

| Role | Summary |
|---|---|
| **Admin** | Everything a teacher can do, plus people, roles, approvals, batches, taxonomy and the audit log. At least one active admin must always exist. |
| **Teacher** | Question bank (all teachers can read every question; each edits their own), tests they own, reports for tests they own or that are assigned to a batch they teach. |
| **Student** | Sees only tests assigned to them (directly or through a batch), takes them, and sees their own results when released. **Has no direct table access**: everything goes through `student_*` RPCs. |
| **Pending** | Signed in with Google but not recognised. Sees a "waiting for approval" page and nothing else. |
| **Disabled** | Blocked immediately, on the next request (RLS checks status on every query), even with a valid JWT. |

## 3. Architecture

```
Browser ──► Next.js App Router on Vercel (exam.acegroupofinstitute.in)
   │          ├─ proxy.ts (Next 16's name for middleware): refresh the Supabase session cookie, gate routes by role (UX only)
   │          ├─ Server Components / Server Actions: staff CRUD and imports, using the USER's session (never the secret key)
   │          └─ Client Components: exam screen (timer, offline queue), editors
   │  @supabase/ssr (publishable key + user session in cookies)
   ▼
Supabase (separate project)
   ├─ Auth: Google provider only in prod
   ├─ PostgREST → public schema: tables with RLS + RPCs (SECURITY DEFINER, search_path='')
   ├─ private schema: NOT exposed (answer keys, key overrides, helper functions)
   ├─ pg_cron: finalize expired attempts every minute
   └─ Storage: bucket question-media (private, RLS via private.can_view_media)
GitHub Actions: CI · nightly pg_dump → Cloudflare R2 (optional, free 10 GB) · daily keep-alive ping · manual "db push" to prod
```

**Stack** (pin exact versions in Phase 0; use the current stable releases):
Node 22 LTS · pnpm workspaces · Next.js (current stable, App Router) · React 19 · TypeScript (strict) · @supabase/ssr ·
TanStack Query (client screens only: exam, live lists) ·
Tailwind CSS v4 · shadcn/ui (Radix) · react-hook-form + zod · supabase-js v2 · react-markdown + remark-math + rehype-katex (no raw HTML) ·
papaparse · SheetJS (install from the cdn.sheetjs.com tarball; the npm copy is outdated) · Recharts · idb-keyval · browser-image-compression ·
@fontsource (Inter, Source Serif 4, Barlow Condensed, Noto Sans Tamil; via `@ace/ui`) · Vitest + Testing Library · Playwright + @axe-core/playwright · pgTAP + `supabase-test-helpers` · k6.

**Environments:** `local` (Supabase CLI in Docker, also used in CI) · `staging` (free Supabase project #2; every Vercel **Preview** deployment points at it) · `prod` (Vercel **Production**).
**Server-side rule:** Next.js server code always acts *as the signed-in user* (cookie session), so RLS still applies. The Supabase **secret key is not used
by the app at all** in v1. If a future task truly needs it, isolate it in one route handler file under `src/server/admin/` with its own tests.
The email/password provider is on **only** in local and CI, for E2E logins. In staging and prod it is off; this is checked in the launch checklist (§11).

## 4. Repo layout (created in Phase 0)

```
package.json            # scripts: check, lint, typecheck, test (fan out with pnpm -r)
pnpm-workspace.yaml     # apps/*, packages/*
.nvmrc .editorconfig .prettierrc eslint.config.js tsconfig.base.json
.github/workflows/{ci.yml, db-push-prod.yml, backup.yml, keepalive.yml}
packages/ui/            # tokens.css (interim brand tokens), tailwind theme preset, fonts, brand/ (logo files); shared by both apps
legacy/                 # old website, frozen; serves www until the cut-over to apps/web
apps/web/               # new public website (www.acegroupofinstitute.in), built in ROADMAP workstream B
apps/exam/
  CLAUDE.md             # app conventions (short)
  next.config.ts (security headers) src/proxy.ts (CSP nonce, session refresh)
  src/app/              # App Router: (auth)/login, pending, disabled · s/… (student) · t/… (teacher) · a/… (admin); layouts per role
  src/features/<feature>/{components,actions.ts,api.ts,schema.ts}
     features: auth, people, batches, taxonomy, questions, imports, tests, attempt, results, reports, audit
  src/lib/              # supabase/{server,client,proxy}.ts, database.types.ts (generated), time.ts, csv.ts, markdown.tsx, errors.ts
  src/components/ui/    # shadcn components
  supabase/config.jsonc supabase/migrations/ supabase/tests/ supabase/seed.sql
  tests/security/       # hostile-client integration tests (supabase-js against local stack)
  e2e/                  # Playwright specs + fixtures (storageState per role)
  load/                 # k6 scripts
```

Conventions: feature folders own their API calls (`api.ts` wraps RPCs with zod-parsed results; `actions.ts` holds Server Actions that
re-validate input with zod); there are no direct `supabase.from()` calls in components. Pages are dynamic (no static caching of user data:
`export const dynamic = 'force-dynamic'` in role layouts) and never cache per-user responses across users. Errors from RPCs use stable codes (`raise exception using errcode='P0001', message='ATTEMPT_CLOSED'`),
mapped to friendly text in `lib/errors.ts`. Generated types are checked in CI (`db:types` must leave no diff).

## 5. Data model

All tables have `created_at timestamptz default now()` and, where mutable, `updated_at` maintained by a trigger. `citext` holds emails.
**RLS is enabled on every table in every schema.** Foreign keys from attempt data (`attempts`, `attempt_answers`, `test_items`) use
`ON DELETE RESTRICT`: content that students have answered can be archived but never deleted.

```sql
-- enums
app_role        = admin | teacher | student
person_status   = pending | active | disabled
question_type   = single | multiple | numeric
test_status     = draft | published | archived
test_mode       = exam | practice
evaluation_mode = teacher | instant      -- teacher (default): nothing is graded until a teacher clicks "Start evaluation"
attempt_status  = in_progress | submitted | auto_submitted
item_status     = active | dropped | bonus

public.people(id uuid pk, auth_user_id uuid unique null → auth.users on delete set null, email citext unique not null,
  full_name text not null, phone text, roll_no text unique null, role app_role default 'student',
  status person_status default 'pending', status_reason text null,   -- e.g. rejection reason, shown to the person
  preferred_language text default 'en' check (preferred_language in ('en','ta')), created_by uuid null, last_login_at timestamptz)
  -- Pre-registered people have auth_user_id null until their first Google login with the same email.

public.exam_categories(id, name unique, short_name, vertical smallint check (vertical in (4,5)), position, archived_at)
  -- e.g. "TNPSC Group 4", "SSC CGL", "RRB NTPC", "Banking (IBPS/SBI)", "Puducherry Govt (VAO/UDC/LDC)", "NEET", "GATE CS".
  -- Category = which exam a student is preparing for. Subject/topic = syllabus. Tags = free-form extras (e.g. "PYQ 2023").
public.batches(id, name unique, category_id → exam_categories, starts_on date, ends_on date, archived_at)
public.batch_members(batch_id, person_id, pk(batch_id, person_id))         -- teachers and students
public.subjects(id, name unique) · public.topics(id, subject_id, name, unique(subject_id, name))

public.question_categories(question_id, category_id, pk(question_id, category_id))   -- one question can serve several exams
public.questions(id, type question_type, subject_id, topic_id null, difficulty smallint check 1..5 null,
  tags text[] default '{}', language text default 'en', source text, owner_id → people,
  current_version_id → question_versions, content_hash text, archived_at)
public.question_versions(id, question_id, version_no int, stem text, stem_ta text null, options jsonb, explanation text, explanation_ta text null,
  media text[] default '{}', fixed_option_order bool default false, created_by, unique(question_id, version_no))
  -- options: [{"id":"k7Qp2xZa","text":"…","text_ta":"…"|null}], 2–6 entries for single/multiple, [] for numeric. IMMUTABLE (trigger blocks UPDATE/DELETE).
  -- English is required; Tamil is optional per field. Missing Tamil falls back to English for that field (the editor flags partial translations).
  -- Option ids are RANDOM opaque strings generated on the server, never "a/b/c": an id must not reveal the authoring position.
  -- The letters A–D are assigned only when the option is shown. fixed_option_order is for "All of the above"-style questions.
private.question_keys(version_id pk → question_versions, correct_option_ids text[] null, numeric_min numeric null, numeric_max numeric null)
  -- CHECK: single → exactly 1 id; multiple → ≥1 id; numeric → min ≤ max, ids null.

public.tests(id, title, description, instructions text, owner_id, category_id → exam_categories, status test_status default 'draft', mode test_mode default 'exam',
  duration_minutes int null,            -- null = untimed (practice only)
  opens_at timestamptz, closes_at timestamptz, late_entry_minutes int null,
  max_attempts int null default 1,      -- null = unlimited (practice only)
  shuffle_questions bool default false, shuffle_options bool default true,   -- per-question fixed_option_order wins
  default_marks numeric(7,3) default 1, default_negative numeric(7,3) default 0,
  answer_not_known_option bool default false,   -- TNPSC-style: adds a 5th choice "Answer not known" (scores 0) to every single-correct item
  blank_penalty numeric(7,3) default 0,          -- marks deducted per item left completely blank (only meaningful with the option above)
  evaluation_mode evaluation_mode default 'teacher',   -- practice mode forces 'instant'
  evaluated_at timestamptz null, evaluated_by uuid null, evaluation_runs int default 0,
  results_released_at timestamptz null, solutions_visible bool default true, published_at timestamptz null)
public.test_sections(id, test_id, title, position, instructions)
public.test_items(id, test_id, section_id, position, question_version_id, marks numeric(7,3), negative_marks numeric(7,3),
  status item_status default 'active', unique(test_id, question_version_id))
private.test_item_key_overrides(test_item_id pk, correct_option_ids text[], numeric_min, numeric_max, reason text not null, changed_by, changed_at)
public.test_assignments(id, test_id, batch_id null, person_id null, CHECK num_nonnulls(batch_id, person_id) = 1, unique per target)
public.test_person_overrides(test_id, person_id, opens_at null, closes_at null, extra_minutes int default 0,
  extra_attempts int default 0, reason text, pk(test_id, person_id))

public.attempts(id, test_id, person_id, attempt_no int, status attempt_status, source text default 'online' check (source in ('online')),
  started_at, deadline_at, submitted_at null, session_nonce uuid, item_order uuid[], option_order jsonb,
  score numeric(9,3) null, max_score numeric(9,3) null, n_correct int, n_wrong int, n_unanswered int, graded_at null,
  -- score/n_*/graded_at stay NULL until evaluation runs. Nothing is computed at save or submit time in 'teacher' mode.
  unique(test_id, person_id, attempt_no))
  -- partial unique index: one in_progress attempt per (test_id, person_id)
public.attempt_answers(attempt_id, test_item_id, selected_option_ids text[] null, numeric_value numeric null, not_known bool default false,
  marked_for_review bool default false, time_spent_ms int default 0, saved_at timestamptz,
  is_correct bool null, marks_awarded numeric(9,3) null, pk(attempt_id, test_item_id))
public.attempt_events(id bigserial, attempt_id, kind text check in ('focus_lost','fullscreen_exit','resume','session_replaced','copy_blocked','offline','online'), at, meta jsonb)
public.audit_log(id bigserial, actor_id, action text, entity text, entity_id uuid, details jsonb, at)   -- append-only
public.import_jobs(id, kind text, filename text, created_by, rows_total, rows_ok, rows_failed, report jsonb, committed bool)
```

**Derived rules (single SQL helpers, reused everywhere):**
- `effective_window(test, person)`: `opens = coalesce(override.opens_at, test.opens_at)`, `closes = coalesce(override.closes_at, test.closes_at)`.
- `deadline_at = least(started_at + (duration_minutes + extra_minutes) * interval '1 min', effective closes)`; untimed → `closes`.
- `max_score` = sum of `marks` over items with status `active` or `bonus`. `dropped` items count for nobody.
- Score per item: "Answer not known" chosen → 0; left blank → `-blank_penalty` (0 by default); correct → `marks`; wrong → `-negative_marks`; `bonus` → `marks` for everyone (including
  people who left it blank); `dropped` → excluded. Multi-correct is all-or-nothing in v1. Numeric is correct iff `min ≤ value ≤ max`.
  The effective key is the override if one exists, else `question_keys`. Arithmetic is `numeric`, never float.
- Rank uses standard competition ranking (1, 2, 2, 4) over each person's **first** completed attempt; percentile = 100 × (#scores ≤ mine) / N.
- `latest_close(test)` = the latest effective close across **all** assignees (including person overrides and reopened attempts).
- `can_evaluate(test)` (teacher mode): published **and** now > `latest_close` **and** no attempt is `in_progress` (expired ones are finalised first).
- `scores_visible(attempt)`: the attempt is graded **and** either the mode is `teacher` and `results_released_at` is set, or the mode is `instant`.
- `solutions_visible(attempt)`: `tests.solutions_visible` and `scores_visible` and now > the **latest effective close across all assignees**
  (including overrides), so an early finisher cannot leak answers to someone still writing. Practice mode: right after each submit.

## 6. Security model

1. **Deny by default.** RLS is on for every table, with no `anon` grants at all. Revoke `EXECUTE` on all functions from `public` and `anon`, then grant per function.
2. **Identity helpers** in the `private` schema (`SECURITY DEFINER STABLE`, `set search_path = ''`): `private.me()` returns the active person id for
   `auth.uid()` or null; `private.my_role()`; `private.is_admin()`; `private.is_staff()`; `private.teaches_test(test_id)`. Every policy uses them,
   so a disabled or pending person matches nothing.
3. **Students have no table policies** except `select` on their own `people` row. All student behaviour goes through `student_*` RPCs that
   check ownership, assignment, time window and nonce.
4. **Staff policies** (sketch; tests in TEST-PLAN §3 are the source of truth):
   - `people`: admin all; teacher select people who share a batch with them; self select. Writes only via admin RPCs (column grants: nobody gets direct `UPDATE`).
   - `questions`/`question_versions`: staff select non-archived; insert/version only via `create_question*` RPCs (owner or admin).
   - `tests` and children: staff select where owner, admin, or `teaches_test`; mutate drafts directly if owner or admin. Published tests change only via RPCs.
   - `attempts`/`attempt_answers`/`attempt_events`: staff select where `teaches_test`. No direct writes by anyone.
   - `audit_log`: admin select; inserts only from definer functions.
5. **`private` schema** is not in PostgREST's exposed schemas. Grant `USAGE` to `authenticated` only so policies can call the helpers; its tables get no grants.
6. **Every RPC:** `SECURITY DEFINER`, `set search_path = ''`, fully qualified names, validates its arguments (lengths, enums, ids that belong to the
   parent), checks the role with the helpers, writes an `audit_log` row for staff mutations, and raises coded errors.
7. **Session nonce:** `student_start_or_resume` rotates `session_nonce`, and all other attempt RPCs require it. An old tab or second device gets
   `SESSION_REPLACED`, and the event is logged. This stops two devices sharing one live attempt while still allowing a legitimate switch.
8. **Server time only.** The client never sends timestamps that matter. Saves are accepted until `deadline_at + 30 s` grace (network latency).
   The client timer is `deadline_at − (Date.now() + serverOffset)`, with `serverOffset` taken from `server_now` on every RPC response.
9. **Content rendering:** markdown without raw HTML, KaTeX for maths, and `rehype-sanitize` as a belt-and-braces layer. Image `src` only from the media bucket.
10. **Storage:** bucket `question-media` is private. Staff can upload (≤ 1 MB after client compression; image MIME types only). Students may read an object only if
   `private.can_view_media(name)` holds: the object belongs to a version in a test where they have an attempt that is in progress, or whose solutions are visible.
11. **HTTP headers** (set in `next.config.ts` `headers()`, nonce-based CSP via `src/proxy.ts`): strict CSP (`default-src 'self'`; `connect-src` = Supabase URL and its `wss:`; `img-src 'self' blob: data:` + Supabase;
    `style-src 'self' 'unsafe-inline'` for KaTeX; `frame-ancestors 'none'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
    `Permissions-Policy` that blocks camera, mic and geolocation.
12. **Anti-cheat is deterrence, not proof.** Copy and context menus are blocked on the exam screen; focus loss, fullscreen exit and session replacement are logged and
    shown to teachers as counts. Nothing auto-submits on tab switch in v1 (configurable later).
13. **Privacy (DPDP Act):** collect only name, email, phone, roll number and batch. Show a privacy notice on first login. Students may be minors, so the institute must collect parental
    consent offline at enrolment. Admins can anonymise a person on request: name → "Removed user", email → hashed, attempts kept for aggregate statistics.
14. **No answer exposure (critical).** Students must not be able to *get*, *check* or *compute* a correct answer by inspecting the page,
    the network traffic or the JavaScript, or by calling the API themselves:
    - **Get:** keys live only in the `private` schema. Student RPCs return only what the student needs to answer: stem, options (opaque id + text),
      media, marks, section. Never keys, explanations, topic, difficulty, tags, source, `is_correct` or scores. Explanations and keys appear only
      through `student_get_result` once `solutions_visible`.
    - **Check:** `student_save_answers` and `student_submit` are *correctness-blind*. Nothing is graded at that point (teacher mode), and responses have
      the same shape, status and code path for right and wrong answers. Validation errors depend only on format (option id belongs to the item, number parses), never on the key.
    - **Compute:** evaluation logic exists **only** in SQL (`private.evaluate_*`), never in JavaScript, so no scoring code ships in any bundle.
      Students have no `EXECUTE` on evaluation, preview, report or question-edit functions.
    - **Infer:** option ids are random, options are shuffled by default, and media paths are random UUIDs (no `answer-b.png`).
      Staff pages' JS chunks can be downloaded by anyone (that is how Next.js works), so they must contain **no data**: all data arrives through authenticated RPCs.
    - **Staff accounts are now the weakest point:** require 2-step verification on staff Google accounts (an admin checklist item), and audit every `get_question_for_edit` call.
    - Enforced by tests SEC-15 to SEC-19 (canary strings seeded in keys and explanations must never appear in any student-facing response, HTML or RSC payload).

## 7. Core flows and RPCs

**First login:** trigger `after insert or update of email on auth.users` → `private.link_person()`: lower-case the email, then:
- a `people` row with that email and no `auth_user_id` → link it and set `last_login_at`;
- a row linked to a *different* auth user → do not link; create nothing; write an audit row `LOGIN_CONFLICT` (admin resolves it);
- no row → insert `status='pending', role='student'` with the name from Google metadata.
The trigger must never throw (a failure would block sign-in): wrap it in an exception handler that logs.
**Bootstrap:** the first admin is inserted with SQL in the dashboard (runbook in `apps/exam/README.md`). Their email is never committed to the repo.

**RPCs** (public, `SECURITY DEFINER`). Inputs are validated; every function returns `server_now`.

| Group | Function | Notes |
|---|---|---|
| Student | `student_dashboard()` | Assigned tests with effective window, attempts used/left and state (`upcoming/open/in_progress/submitted/missed`), plus past attempts with score only when visible |
| | `student_start_or_resume(test_id)` | Checks published, assigned, window, late-entry cutoff and attempts left. Creates an attempt (persisting shuffled `item_order`/`option_order`) or resumes the in-progress one; rotates the nonce |
| | `student_get_paper(attempt_id, nonce)` | Sections, items in attempt order, stems, options in attempt order, media paths and saved answers. **Never keys.** Only while `in_progress` |
| | `student_save_answers(attempt_id, nonce, answers jsonb)` | Batch upsert (≤ 50 per call). Validates that option ids belong to the item, that numeric values parse, and the grace deadline. Returns accepted ids plus rejected ids with reasons |
| | `student_log_events(attempt_id, nonce, events jsonb)` | ≤ 50 per call, rate-limited per attempt |
| | `student_submit(attempt_id, nonce)` | Idempotent. Teacher mode: just closes the attempt (no grading). Instant mode: also evaluates this attempt |
| | `student_get_result(attempt_id)` | Before release: only "submitted, awaiting results". After: score, sections, rank and percentile; per-item key, explanation and marks if `solutions_visible` |
| | `update_my_profile(full_name, phone, preferred_language)` | Self only. Identity always comes from `auth.uid()`: **no RPC takes an "acting user/admin id" argument** |
| Staff | `create_question(payload)`, `create_question_version(question_id, payload)` | Atomic write to the version and `private.question_keys`; recomputes `content_hash` |
| | `get_question_for_edit(question_id)` | Includes the key |
| | `import_questions(rows jsonb, dry_run bool)` | Row-level report; all-or-nothing commit |
| | `preview_test(test_id)` | Paper as a student would see it, with no attempt created |
| | `publish_test(test_id)` | Validates: ≥ 1 item, keys present, window valid, ≥ 1 assignment, duration set for exam mode. Afterwards items are locked |
| | `update_published_test(test_id, patch)` | Only `closes_at` (extend), title/instructions, and assignments (add only). `evaluation_mode` is locked once any attempt exists |
| | `test_live_status(test_id)` | During the window: counts of not started / in progress / submitted, with names. **No scores** (none exist yet) |
| | `set_person_override(test_id, person_id, …)`, `reopen_attempt(attempt_id, extra_minutes, reason)` | For network failures and illness |
| | `start_evaluation(test_id)` | Owner or admin. Refused with `TEST_NOT_CLOSED` until `can_evaluate`. Finalises stragglers, then grades **all** completed attempts set-based in one transaction under `pg_advisory_xact_lock` (a double click cannot run it twice). Re-running it is the re-evaluation (after key fixes); score deltas are audited. Sets `evaluated_at`, increments `evaluation_runs` |
| | `correct_item_key(item_id, key, reason)`, `set_item_status(item_id, status, reason)` | Marks the test "needs re-evaluation"; the teacher re-runs `start_evaluation` |
| | `release_results(test_id)` / `unrelease_results(test_id)` | Refused with `NOT_EVALUATED` until evaluated, and while "needs re-evaluation" |
| | `report_test(test_id)`, `report_items(test_id)`, `report_person(person_id)`, `report_batch(batch_id)` | §8.7 |
| Admin | `admin_upsert_people(rows jsonb, dry_run)` | Bulk pre-registration with batches |
| | `admin_approve(person_id, role, batch_ids)`, `admin_reject(person_id, reason)`, `admin_set_role`, `admin_set_status(person_id, status, reason)`, `admin_anonymise` | Last-admin guard; an admin cannot disable or demote themselves |
| Internal | `private.evaluate_attempts(test_id, attempt_ids[] null)` (the only grading code, shared by both modes), `private.finalize_expired()` (pg_cron, every minute), `private.link_person()` | |

**Attempt lifecycle:** `in_progress` → (`student_submit`) `submitted` | (deadline passed → `finalize_expired`, or lazily inside any student RPC) `auto_submitted`.
`reopen_attempt` puts an attempt back to `in_progress` with a new deadline and keeps its answers (audit-logged).

**Test lifecycle (default, teacher mode):** `draft` → `published` → window ends (*closed*) → teacher clicks **Start evaluation** (*evaluated*;
staff can now see scores and item analysis, and fix keys and re-evaluate) → teacher clicks **Release results** (*released*; students see scores, then solutions).
"Needs re-evaluation" is derived: a key, item status or attempt changed after `evaluated_at`.
**Instant mode (optional per test, forced for practice):** each attempt is evaluated on submit and its score is visible at once. Solutions still wait for `latest_close`.
A key correction in instant mode re-runs `start_evaluation` (allowed at any time in this mode).

## 8. Features by screen (match `mockup.html`)

### 8.1 Auth
`/login`: "Continue with Google" button, institute branding, privacy link. `/pending`: waiting page with the institute phone number; it checks status every 30 s.
`/disabled`: a short message, plus `status_reason` if the admin gave one (for example "Not an ACE student. Call the office."). Routing by role: student → `/s`, teacher → `/t`, admin → `/a` (admins also see the teacher navigation).

### 8.1a Staff dashboard and Results hub
- **Dashboard** (`/t`): a **Needs your action** queue first (tests closed and waiting for *Start evaluation*, evaluated tests waiting for
  *Release*, "needs re-evaluation" warnings, pending approvals for admins), then *Live now* (open tests with in-progress and submitted counts),
  *Upcoming*, and *Recently released*.
- **Results** (`/t/results`): every test the teacher can see, filterable by category, batch, status (open / awaiting evaluation / evaluated /
  released) and date, plus a student lookup leading to the student report.

### 8.2 Admin
- **People** (`/a/people`): tabs *Pending (n)* · *Students* · *Staff*; search; filter by batch and status; inline role/status change with confirmation;
  bulk *Add people* via CSV (`email, full_name, roll_no, phone, role, batches`) with a dry-run preview.
- **Batches** (`/a/batches`): CRUD, members (add teachers and students), archive.
- **Taxonomy** (`/a/taxonomy`): **exam categories** (seeded from the old exam list: TNPSC groups, SSC, RRB, UPSC, Banking, LIC,
  Puducherry Govt VAO/UDC/LDC, NEET, GATE, CAT, NET), and subjects with their topics. Archive in place of delete when in use.
- **Audit log** (`/a/audit`): filter by actor, entity and date.

### 8.3 Question bank (teacher)
List with search (stem text), filters (category, subject, topic, type, difficulty, tag, owner, "used in test") and pagination of 50.
Editor: type picker → stem in **English and Tamil tabs** (markdown with live preview, maths, image upload) → options (2–6, each with English and
optional Tamil; tick the correct one or ones) or numeric range → explanation (English and Tamil) → categories/subject/topic/difficulty/tags.
The bank list shows a "Tamil ✓ / partial / –" badge plus **Last used** and **Times used** columns (derived from `test_items`; no separate history table). Saving makes a new version when the question is already used in a test; otherwise it
replaces the draft version. A non-owner sees **Duplicate** in place of Edit. Archive in place of delete.

### 8.4 Imports
Downloadable CSV and XLSX templates. Columns:
`type, categories, subject, topic, difficulty, tags, stem, stem_ta, option_a … option_f, option_a_ta … option_f_ta, correct, numeric_min, numeric_max, explanation, explanation_ta`
The wizard has **defaults for the whole file** (category, subject, type = single), so a teacher's sheet can be just questions, options and answers.
**Legacy headers are accepted as aliases** (`question_text_english`, `question_text_tamil`, `option_a_english`, `option_a_tamil`, …, `correct_option`), so the
question bank from the 2025 app (§13) and its existing Excel sheets import unchanged.
(`correct`: `B` or `A;C`, meaning the option columns; the server swaps letters for random option ids on import; tags `;`-separated;
optional `fixed_order` = `yes` for "All of the above" questions). Wizard: upload → parse in the browser (UTF-8 with or without BOM; XLSX first sheet;
≤ 2,000 rows and ≤ 5 MB) → dry-run RPC → preview table with per-row errors and duplicate warnings ("looks like Q-1042") → choose
*skip duplicates* or *import anyway* → commit → summary saved in `import_jobs`.

### 8.5 Test builder
Steps: **Details** (title, category, mode, instructions) → **Questions** (sections; add from the bank with filters; *auto-pick N by topic and difficulty*; reorder by drag;
per-item marks and negative-mark overrides. **Smart pick** options: *avoid questions used in any test in the last N days* and *avoid questions
the assigned students have already seen*; if too few remain, it fills from the least recently used and says how many repeats it added) → **Rules** (duration, window, late-entry cutoff, attempts, shuffling, marking presets:
*NEET +4/−1*, *SSC +2/−0.5*, *GATE 1/3 negative*, *TNPSC (option E "Answer not known" + blank penalty)*, *No negative*, Custom; **Evaluation:** *When I click Start evaluation* (default) or
*Instantly when each student submits*) → **Assign** (batches and individual students) →
**Review and publish** (checklist from `publish_test`, then *Preview as student*). A published test shows a lock banner listing what can still change.

### 8.6 Evaluation and release (`/t/tests/:id/evaluate`)
A stepper *Closed → Evaluated → Released*. **While open:** live counts (not started / in progress / submitted) and the *Start evaluation* button,
disabled with the reason ("Opens for evaluation after 6:00 PM; 1 student has extra time until 6:20 PM"). **After close:** the submission summary
and *Start evaluation*, with a confirmation dialog. **After evaluation:** the time and the person who ran it, flagged questions ("check key?") linking to item analysis,
*Re-evaluate*, and *Release results to students* (with a toggle for showing solutions). **After release:** *Unrelease*, plus a warning that re-evaluating changes what students see.

### 8.7 Reports (available once a test is evaluated; before that, only submission counts)
- **Test** (`/t/tests/:id/report`): tiles (attempted / assigned, average, median, highest, pass count if a pass mark is set), score histogram,
  section averages, student table (rank, score, time taken, focus-loss count, status) with CSV export, and a "not attempted" list.
- **Item analysis:** per item, % correct, % skipped, discrimination index (top 27% vs bottom 27%), option distribution and average time.
  **Auto-flag** items with % correct < 20% or negative discrimination as "check key?", with one click to key correction.
- **Student** (`/t/people/:id`): score trend across tests, subject/topic accuracy and attempts list. **Batch:** averages per test and a topic heatmap.

### 8.8 Student
- **Dashboard** (`/s`): grouped by exam category when a student is in more than one; *Open now* cards (countdown to close, duration, attempts left, Start/Resume) · *Upcoming* · *Completed*
  (score once released, otherwise *Submitted: awaiting results*) · a small trend line once there are ≥ 2 released results.
- **Instructions** (`/s/tests/:id`): rules, marking, duration, "I have read the instructions" checkbox, Start.
- **Exam screen** (`/s/attempt/:id`): header with the test name, a server-synced timer (turns amber at 5 min and red at 1 min) and a save-status pill
  (*Saved*, *Saving…*, *Offline: 3 answers waiting*); section tabs; question with options; buttons *Clear*, *Mark for review*, *Save and next*;
  a palette (Not visited / Not answered / Answered / Marked / Answered and marked, colour plus shape so it works without colour;
  "Answer not known" counts as answered); when the test has the option, every single-correct item shows **E: Answer not known** last, never shuffled;
  a **language switch (English / தமிழ்)** that defaults to the student's preference and can be flipped per question (answers are stored by option id, so
  switching never changes an answer); a **Progress summary** panel with *Go to first unanswered* and *Go to first marked*;
  Submit with a summary dialog (counts per status). Mobile: the palette is a bottom sheet. Autosave: debounce 1.5 s, flush every 5 s,
  IndexedDB queue, flush on `online` and before submit. Before unload, warn if the queue is not empty.
- **Result** (`/s/results/:id`): score and percentage, accuracy (correct ÷ attempted), average time per question, rank and percentile, section breakdown, per-question review with your answer, the correct answer and the explanation
  (when solutions are visible).

## 9. Phases

Every phase finishes with: tests from `TEST-PLAN.md` for that phase passing, `pnpm check` green, a ROADMAP update, and a staging deploy from Phase 1 on.

**Phase 0: Foundations**
pnpm workspace, shared lint/format/tsconfig, `packages/ui` (interim tokens from `docs/PROJECT.md`, self-hosted fonts), Next.js app with
`@supabase/ssr` clients and `proxy.ts`, role layouts and an empty page per route, Tailwind and shadcn, supabase-js client, `supabase init` with Google and (local-only) email providers in
`config.jsonc`, pgTAP and helpers wired up, Vitest, Playwright, CI workflow (install → lint → typecheck → unit → `supabase start` → `db reset` →
`test db` → build → e2e), a Vercel project `ace-exam` (Root Directory `apps/exam`, framework Next.js, "Ignored Build Step" that skips builds when
neither `apps/exam` nor `packages` changed), security headers, a secret scan (gitleaks) in CI and as a pre-commit hook, ESLint `no-console` for `src/`, and `apps/exam/CLAUDE.md` and `apps/exam/README.md` (setup and runbook skeleton).
*Accept:* CI is green on an empty app; the Vercel preview URL serves the shell with the CSP active; `supabase test db` runs a sample test.

**Phase 1: Identity and admin**
Migrations: enums, `people`, `exam_categories`, `batches`, `batch_members`, `subjects`, `topics`, `audit_log`, the `private` helpers, the link trigger, admin RPCs, the seed.
UI: login, pending, disabled, admin People (with CSV upsert), Batches, Taxonomy (categories, subjects, topics), Audit, and the staff dashboard shell (§8.1a; its queues fill in as later phases land).
*Accept:* the full AUTH and ADM sections of TEST-PLAN pass; a pre-registered person logs in and lands on the right home; an unknown person shows up in Pending.

**Phase 2: Question bank**
Migrations: `questions`, `question_categories`, `question_versions` (immutability trigger), `private.question_keys`, storage bucket and policies, question RPCs, `import_jobs`.
UI: bank list, editor with English/Tamil tabs and markdown and maths preview, image upload, duplicate/archive, import wizard and templates.
Migration task: export the 2025 app's `questions` table (with subjects) to CSV and import it through the wizard using the legacy aliases (duplicates are detected as usual).
*Accept:* the QB and IMP sections pass; a 2,000-row Tamil and English XLSX imports in under 30 s with correct errors.

**Phase 3: Tests and assignment**
Migrations: `tests`, `test_sections`, `test_items`, `test_assignments`, `test_person_overrides`, builder and publish RPCs, `preview_test`.
UI: test list, builder steps, marking presets (including TNPSC option E and the blank penalty), auto-pick, assign, publish checklist, lock banner, overrides dialog.
*Accept:* the TST section passes; a published test cannot have its items changed by any means (UI or direct API).

**Phase 4: Taking a test**
Migrations: `attempts`, `attempt_answers`, `attempt_events`, student RPCs, `finalize_expired` with pg_cron.
UI: dashboard, instructions, exam screen (desktop and mobile), offline queue, session-replaced flow, submit dialog.
*Accept:* the ATT section passes, including network-drop, refresh, second-device and deadline E2E cases; a 200-question test stays smooth on a mid-range Android device (Playwright mobile emulation with a 4× CPU throttle).

**Phase 5: Evaluation and results**
`private.evaluate_attempts`, `start_evaluation`, instant mode, the visibility helpers, key correction, drop/bonus, re-evaluation,
release/unrelease, `test_live_status`, `student_get_result`, the evaluation screen, the result screen, and the Results hub with the dashboard's action queue.
*Accept:* the EVL and REL sections and SEC-15 to SEC-19 pass; table-driven grading cases match hand-computed expectations to 3 decimals;
evaluating 300 attempts × 200 items takes < 10 s on staging.

**Phase 6: Reports**
Report RPCs, test/item/student/batch screens, CSV export, key-check flags. *Accept:* the RPT section passes; reports for 300 attempts × 200 items return in < 2 s on staging.

**Phase 7: Hardening and launch**
Security review against TEST-PLAN §5, k6 load test on staging (TEST-PLAN §6), axe accessibility pass, backup and keep-alive workflows,
restore drill (restore the latest R2 dump into local and run the tests), launch checklist (§11), UAT with real staff (TEST-PLAN §7).

## 10. Edge cases the design must handle
(Each maps to test ids in TEST-PLAN.)
- Starting late → less time (deadline capped at close); late-entry cutoff for live mocks.
- Refresh, crash, battery dies, app switch → resume with answers and the remaining server time.
- Network drop mid-test → local queue, clear status, sync on reconnect; answers arriving after deadline + 30 s are rejected and reported to the student.
- Two tabs or devices → the newer session wins; the old one shows *Continue here* (rotates again).
- Device clock wrong → the timer uses the server offset.
- Never submitted → auto-submitted by cron within 1 minute of the deadline, or lazily on the next RPC.
- Deadline passes while the submit request is in flight → idempotent submit; the end state is consistent.
- A student is removed from the batch mid-attempt → the in-progress attempt may finish; no new attempts.
- A student is disabled mid-attempt → their next RPC fails; cron auto-submits at the deadline.
- An admin extends `closes_at` after some students finished → those students' solutions stay hidden until the new close.
- Per-student extra time or a reopened attempt → solutions are hidden for everyone until that student's close.
- Wrong official key discovered later → override, re-evaluate, deltas audited, ranks recomputed; if already released, students see the new scores.
- Teacher clicks *Start evaluation* twice, or two teachers click at once → the advisory lock serialises the runs; the result is identical.
- *Start evaluation* while one student has extra time → refused, with that student's name and close time.
- An attempt is reopened after evaluation → the test shows "needs re-evaluation"; release is blocked (or, if already released, that student sees "awaiting results") until it is re-run.
- A student tries to check an answer by watching the save response → responses are identical for right and wrong answers (SEC-16).
- A question is edited after being used → a new version; old results are untouched.
- A question is archived while in a draft test → stays in the draft, flagged in the builder; publish is blocked until it is resolved.
- The last admin tries to demote or disable themselves → refused.
- A Google account email changes, or the same person signs in with a second Gmail → a pending duplicate that an admin can merge (v1: admin disables the duplicate; the merge tool comes later).
- Email case and whitespace differences in imports → normalised; Gmail dots are **not** stripped.
- CSV quirks: BOM, CRLF, quoted commas and newlines, Excel number formatting of numeric answers (`0.50` vs `.5`), decimal comma, blank trailing rows, formulas (use computed values).
- Numeric answers: negatives, decimals, ranges, exact match (min = max), scientific notation rejected with a clear message.
- Multi-correct where the student selects none, or all.
- TNPSC-style tests: blank vs "Answer not known" are different (blank is penalised, not-known scores 0); the submit dialog warns "12 questions are blank and each costs −X".
- Ties in rank; a single participant (percentile 100); zero participants (empty report state).
- Tests with 0 negative marking, or a negative total score (allowed; shown as is).
- Very long stems, Tamil text, maths inside options, images that fail to load (a retry button; the question stays answerable).
- Time zone: everything shown in IST; the window picker is in IST whatever the browser's zone is. Server Components render on Vercel in UTC, so always format with an explicit `Asia/Kolkata` zone (watch for hydration mismatches).
- pg_cron is down → the lazy finalisation in RPCs still closes attempts.
- Free-tier pause (7 days of no activity) → the keep-alive workflow; the runbook covers how to unpause.

## 11. Operations
- **Env vars (Vercel, per environment):** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (public by design; Preview → staging, Production → prod). CI secrets: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD_{STAGING,PROD}`,
  `SUPABASE_PROJECT_REF_{STAGING,PROD}`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_ENDPOINT`, `BACKUP_ENCRYPTION_KEY`. Never commit any secret key.
- **Google OAuth:** Google Cloud project → OAuth consent screen (External, scopes `openid email profile` only) → **publish the app** (testing mode
  caps you at 100 test users) → web client with the Supabase callback URL → add `https://exam.<domain>` and the preview URLs to Supabase redirect allow-list.
- **Domains (DECISIONS D15):** `exam.acegroupofinstitute.in` is added to the `ace-exam` Vercel project (a CNAME at the DNS host, with the
  value Vercel shows). `www` and the apex stay on the legacy Vercel project until the website cut-over moves them to `ace-web`; the apex
  always redirects to `www`. Supabase auth cookies stay host-only (never set a `domain` option), so the website can't see them.
  Google OAuth: add `acegroupofinstitute.in` as an authorised domain; the home page is `https://www.acegroupofinstitute.in` and the
  privacy policy is a page on `www` (it must exist before the Google app is published).
- **Vercel plan:** the Hobby (free) plan is for non-commercial use only under Vercel's terms. An institute's sites are commercial, so budget for Pro
  (one seat; covers the website and the exam app) or confirm otherwise with Vercel. Check current terms and pricing at setup.
- **Migrations to prod:** only through `db-push-prod.yml` (manual dispatch, protected environment, runs `supabase db push` after the tests).
- **Backups:** nightly `supabase db dump` → `age`-encrypted → R2 with a 30-day lifecycle rule. Quarterly restore drill.
- **Keep-alive:** a daily workflow calls a `ping()` RPC (free projects pause after 7 days without activity).
- **Monitoring:** Vercel Analytics and logs, plus the Supabase logs. Optional Sentry free tier with PII scrubbing.
- **Launch checklist:** email provider OFF in prod · `anon` has no table grants (`select … from information_schema.role_table_grants`) · RLS on for all tables
  (`select relname from pg_class … where relrowsecurity = false` returns nothing) · `private` is not in the exposed schemas · CSP verified ·
  first admin bootstrapped · backups produced and restore tested · privacy page live on `www` · Google app published · no third-party scripts on `exam.`.
- **Cost:** Supabase free (500 MB DB, 1 GB storage, 50k MAU) · R2 free tier for backups · Vercel (see the plan note above). Move to Supabase Pro (~US$25/month:
  no pausing, daily backups, more compute) before the first high-stakes live mock, or if the load test shows the free compute is too small.

## 12. Decisions confirmed by the owner (2026-12-09)
All defaults below are **confirmed**.
1. Teachers author questions (with answer keys) in Excel and import them (§8.4). There is **no** import of student responses: students always answer online.
   Evaluation is teacher-triggered by default; instant evaluation is an option per test.
2. Teachers can edit only their own questions (others duplicate). Should any teacher be able to edit any question? **Default: own only.**
3. Teachers see reports only for their own tests and tests assigned to their batches. **Default: yes.**
4. Do students see the leaderboard (other names) or only their own rank? **Default: own rank and percentile only.**
5. Bilingual: **revised after the prior-art review (§13).** v1 stores English and Tamil for every field and gives students a language switch,
   as the 2025 app did. Showing both languages side by side waits for v2.
6. Subdomain name: **default `exam.acegroupofinstitute.in`.**
7. Students without a Google account: **default: not supported in v1** (an email OTP fallback can be added later).
8. Do practice tests (unlimited attempts, instant solutions) belong in v1? **Default: yes** (cheap to build: it is a mode flag).
9. Vercel plan: Hobby (free) is non-commercial only. **Pro** for production.
10. Should students be able to flag a question as wrong during or after a test ("report an issue")? **Default: not in v1.**

> Brief was dictated by voice. Readings used: "Superbase" = Supabase · "deploying universally" = deploying on Vercel ·
> "ECS" = easy (the exam app goes first because it is design-light) · "BA" = banking exams · "Induces" = students/end users. All confirmed.

## 13. Prior art reviewed (2026-12-09)
- **`aceexam` repo (Aug 2025, 4 commits):** a Next.js prototype, "Ace Test Preparation". It had Google sign-in (NextAuth v4), a dashboard and
  a staff sidebar (Dashboard, User Management, Topics, Categories, Questions, Tests, Results). **No data layer, roles, questions, tests or
  evaluation logic existed**, and any Google account reached the dashboard (client-side redirects only). Nothing is reused. Its feature map is
  covered here: Categories → `exam_categories`, Topics → subjects/topics, Results → §8.1a.
- **OMR vendor templates (Nov 2026):** 100- and 200-question sheets with options A–E, an 8-digit roll number, batch, mobile and test date.
  These drove the TNPSC-style "Answer not known" option, the blank penalty, `roll_no`, and the deferred OMR-import note in §1.
- **`institute_exam_software` repo (Oct 2025, 12 commits): the app that ran before.** Next.js 14 + Supabase, Google sign-in, admin approval,
  subjects, CSV import (English + Tamil), test creation with "smart" question selection, a timed exam with an English/Tamil switch, mark for revisit,
  a progress summary, autosave, and immediate results with a question-by-question review. **Kept as features:** bilingual content and the switch,
  smart selection (improved: also avoids questions the batch has already seen), rejecting with a reason, the progress summary, accuracy and time per question,
  and the legacy CSV headers. **Its failures, each designed out here:**

  | 2025 problem | Effect | Fix in this plan (test) |
  |---|---|---|
  | `questions` readable by every signed-in user, and the test page loaded `questions(*)` into the browser | Every answer key was visible in DevTools | `private` keys, minimal student payload (SEC-15, SEC-19) |
  | Score computed in the browser and written by the client; `console.log` printed the correct option | Any student could see answers or set their own score | SQL-only evaluation; no student writes to attempts (SEC-16, SEC-17, ATT-08) |
  | Users could `UPDATE` their own profile row, including `is_admin` | Anyone could make themselves admin | Column grants, RPC-only role changes (ADM-04) |
  | `approve_user(user_id, admin_id)` trusted the `admin_id` argument | Anyone could approve themselves by passing an admin's id | Identity only from `auth.uid()` (ADM-15) |
  | "Temporary" `DISABLE ROW LEVEL SECURITY` script run against profiles | All profiles open to the public key | CI fails if any table has RLS off (SEC-20) |
  | `.env.local` with the **service-role key** committed and pushed | Full database bypass for anyone who sees the repo | Secret key never used by the app; gitleaks in CI (SEC-21) |
  | Timer computed from the device clock | Changing the phone's clock bought time | Server deadline (ATT-07, ATT-14) |
  | Hard deletes with `ON DELETE CASCADE` from questions to responses | Deleting a question erased students' answers | Archive only; attempt-linked FKs `on delete restrict` (QB-08) |
  | SQL run by hand in the dashboard, several conflicting "fix" scripts | Nobody knew the real schema | Migrations in git, CI resets and tests them |
  | Every active test visible to every student; one attempt; results always immediate | No batches, retakes or controlled release | Assignments, attempts setting, teacher-triggered evaluation |
  | Edit question/test and analytics marked "coming soon" | Mistakes could only be fixed by deleting | Versioning, key correction, reports |
