# ACE Institutes Exams (`apps/exam`)

Online tests for ACE students, at `exam.acegroupofinstitute.in`. Next.js 16 + Supabase.

## Set up (once)

1. Node 22 (`nvm use`) and pnpm via corepack: `corepack enable pnpm`.
2. Docker: the local Supabase runs in it. This Mac uses **Colima** (installed in `~/.local/bin`, no admin rights):
   `colima start` once after each reboot (`colima stop` to free memory). Docker Desktop or OrbStack work too.
3. From the repo root: `pnpm install`.
4. In `apps/exam`: copy `.env.example` to `.env.local` and `supabase/.env.example` to `supabase/.env`.
5. `pnpm db:start`, then put the printed publishable key into `.env.local`.
6. `pnpm db:reset` loads the seeded people (TEST-PLAN §2). With `EXAM_PASSWORD_LOGIN=on` in `.env.local`, the sign-in page shows a
   test form: sign in as `admin.a@example.com`, `teacher.t1@example.com`, `student.s1@example.com`, `pending.p1@example.com` or
   `disabled.d1@example.com` with the password `local-e2e-password`. This form never appears in production.

## Everyday commands (in `apps/exam`)

| Command         | What it does                                             |
| --------------- | -------------------------------------------------------- |
| `pnpm dev`      | App on http://127.0.0.1:3000                             |
| `pnpm test`     | Unit and component tests (Vitest)                        |
| `pnpm test:db`  | Database tests (pgTAP; needs `pnpm db:start`)            |
| `pnpm test:e2e` | End-to-end tests against a production build (Playwright) |
| `pnpm db:reset` | Rebuild the local database from migrations and seed      |
| `pnpm db:types` | Regenerate `src/lib/database.types.ts` after a migration |

## Question bank (Phase 2)

- Teachers and admins: `/t/questions` (bank), `/t/questions/new` (editor), `/t/questions/import` (Excel or CSV).
- Seeded questions: t1 owns Q-1 (bilingual) and Q-2 (numeric); t2 owns Q-3 (multiple correct).
- Import columns: download the template on the import page. The 2025 app's headers (`question_text_english`,
  `option_a_tamil`, `correct_option`, …) are accepted as they are. Subjects, topics and exam categories must already exist
  (admins can tick "create topics"); nothing else is created silently.
- Maths: `$x^2$` inline, `$$\frac{a}{b}$$` on its own line for display. Images: the editor's Image button uploads to the
  private `question-media` bucket (≤ 1 MB, shrunk in the browser) and inserts `![image](media:<uuid>.webp)`.
- Answer keys live in `private.question_keys`; only `get_question_for_edit` (staff, audited) returns them.

## Test builder (Phase 3)

- Teachers and admins: `/t/tests` (list), `/t/tests/new`, then the five builder steps at `/t/tests/<id>?step=…`, and
  `/t/tests/<id>/preview` (the paper as a student sees it, without answers).
- Seeded tests (`supabase/seed.sql`): T-DRAFT, T-UPCOMING (SSC), T-OPEN (B1 and s4), T-TNPSC, T-PRACTICE, all owned by t1,
  and T-B2 owned by t2. Twelve "Seed sum n" questions feed smart pick.
- Publishing freezes questions, versions and marks (database triggers, not just the UI). After that only the title,
  instructions, a later closing time, marking mode (until someone starts), solutions visibility, extra batches or
  students, and per-student exceptions can change; anything else means Duplicate.
- Times are entered and shown in IST whatever the device's time zone.

## Taking a test (Phase 4)

- Students: `/s` (dashboard), `/s/tests/<id>` (instructions and Start), `/s/attempt/<attempt id>` (the exam screen),
  `/s/results/<attempt id>` ("Awaiting results" until the test is evaluated and released).
- Answers are kept in the browser (IndexedDB) and sent in batches; the pill in the header shows Saved, Saving… or
  "Offline · N answers waiting". The timer runs from the server's clock, and the attempt is submitted at zero, on the
  device and again by the database (`finalize-expired-attempts`, every minute, via pg_cron).
- Opening the attempt in another tab or device moves it there; the first one shows "Opened elsewhere".
- Sign in locally as `student.s1@example.com` / `local-e2e-password` and use T-OPEN or T-TNPSC (one attempt each; run
  `pnpm db:reset` to try again). E2E builds a fresh test per flow (`e2e/support/api.ts`).

## Evaluation and results (Phase 5)

- Staff: `/t/tests/<id>/evaluate` (Closed → Evaluated → Released), `/t/results` (every published test by phase), and
  the dashboard's "Needs your action" queue (evaluate, re-evaluate, release).
- Evaluation opens once nobody can still write: the window, every exception's extra time and any reopened attempt
  have closed. Instant-mode tests are marked on submit and can be re-run after a key fix.
- Fixing a key changes this test only. Drop removes a question from everyone's score and the total; bonus gives
  everyone full marks. Each of these, and reopening an attempt, needs a reason, is audited, and asks for a re-run
  before release.
- Students see score, rank and sections once results are released (or straight away in instant mode), and the
  answers and explanations only when solutions are on and the last student's time is up.
- Seed: T-CLOSED (to evaluate), T-EVALUATED (to release), T-RELEASED (s1 sees 5.5 / 8, 1st of 2), T-INSTANT.

## Deploying

Vercel project `ace-exam`, root directory `apps/exam`. Preview deployments use the staging Supabase project; production uses prod.
`vercel.json` skips a build when neither this app nor a shared package changed.

## Runbook

### First admin (once per Supabase project)
Nobody can approve the first admin, so add them with SQL in the Supabase dashboard (SQL editor). Their email is never committed:

```sql
insert into public.people (email, full_name, role, status)
values (lower('<their Google email>'), '<Full Name>', 'admin', 'active');
```

They then sign in with Google, and the sign-in links to this row. Make a second admin from the People page straight away, so the
last-admin guard never locks the institute out.

### Someone sees "Waiting for approval" but should not
Their Google email didn't match anyone on the list. Approve them on **People → Waiting for approval**, or add the right email and
reject the stray one. "Sign-in conflict" rows in the audit log mean two Google accounts claimed one email; fix the email on the person.

### Everything else
Filled in during Phase 7 (PLAN §11): backups and restore, unpausing a free Supabase project, key correction during a live test,
and who to call.
