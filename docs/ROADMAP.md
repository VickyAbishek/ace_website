# Roadmap

Status key: `[ ]` not started · `[~]` in progress · `[x]` done · `[!]` blocked

## Workstream A: Exam platform (current focus)
Plan: `exam-platform/PLAN.md` · Tests: `exam-platform/TEST-PLAN.md` · Mockup: `exam-platform/mockup.html`

- [x] Gate 0a: open questions answered (PLAN §12, 2026-12-09)
- [x] Prior-art review: `aceexam` prototype, OMR templates, and the 2025 app `institute_exam_software` (PLAN §13)
- [ ] **Owner action:** rotate the 2025 app's Supabase keys (service-role key leaked in git), then export its question bank and pause or delete that project
- [x] Gate 0b: owner approves the HTML mockup (v3, 2026-12-10, DECISIONS D16)
- [x] Repo and domains settled: this repo holds both apps; `www` = website, `exam.` = exam platform (DECISIONS D15)
- [~] Phase 0: Monorepo, tooling, CI, Supabase local, Vercel deploy skeleton (done locally 2026-12-10: unit, pgTAP and E2E green on the local stack; first CI run waits for the push; Vercel and hosted Supabase deferred, see below)
- [~] Phase 1: Auth (Google), people and roles, batches, admin user management, audit log (done locally 2026-12-11: pgTAP 113, unit 90, E2E 47 green; open: the supabase-js SEC suite, an admin_anonymise button, a real Google login in UAT)
- [~] Phase 2: Question bank (CRUD, versions, taxonomy, maths, images, CSV/XLSX import) (done locally 2026-12-11: pgTAP 214, unit 167, E2E 50 green; 2,000-row import: dry run 2.7 s + commit 3.1 s; open: import the 2025 app's question bank once the owner exports it; carried to later phases from the security review: Phase 3 must redefine `private.version_in_use()` with a pgTAP test that a used version is never edited in place, Phase 4 must make `private.can_view_media()` check the student's own attempt, and Phase 7 adds an orphaned-image sweep and alerting on bulk `QUESTION_KEY_VIEWED`)
- [~] Phase 3: Test builder, scheduling, assignment, student preview, publish lock (done locally 2026-12-11: pgTAP 329, unit 194, E2E 59 green; TNPSC preset values accepted as placeholders (DECISIONS D20); carried to Phase 4: replace the `private.test_has_attempts()` stub and switch "already seen" in smart pick from assignment overlap to real attempts)
- [~] Phase 4: Test taking (start/resume, timer, autosave, offline queue, submit, auto-submit) (done locally 2026-12-11: pgTAP 423, unit 213, E2E 69 green incl. network drop, refresh, second device and the 1-minute deadline; open: the 200-question smoothness check on mobile emulation with a 4× CPU throttle is not yet measured (the seed bank has too few questions; do it once the real bank is imported); carried to Phase 5: grading, instant-mode results (`student_get_result` always says "awaiting"), students seeing images after solutions are released, and switching smart pick's "already seen" to real attempts)
- [~] Phase 5: Evaluation (teacher-triggered by default, instant optional), key correction and re-evaluation, release, student results, answer-leak tests (done locally 2026-12-12: pgTAP 552, unit 217, E2E 80 green; 300 attempts × 200 items grade in ~1.5 s (target < 10 s); open: `list_results` has no student lookup yet (it leads to the Phase 6 student report); smart pick's "already seen" still uses assignment overlap (carried to Phase 6); the Phase 4 200-question mobile check is still open)
- [~] Phase 6: Statistics and reports, CSV export (done locally 2026-12-15: pgTAP 620, unit 227, E2E 98 green; 300 attempts × 200 items locally: report_test 0.12 s, report_items 0.15 s, report_person 0.02 s, report_batch 0.67 s (target < 2 s on staging); also closed from Phase 5: the Results hub's student lookup, and smart pick's "already seen" now uses real attempts; open: confirm the timings on staging (RPT-07), and a pass mark for the "pass count" tile (no such field yet; see deviations))
- [~] Phase 6b: Automatic results: the teacher sets a publication time when scheduling (`results_release_at`, default close + 30 min), pg_cron grades and publishes, no manual Evaluate/Release step (DECISIONS D21) (done locally 2026-12-25: pgTAP 641, unit 230, E2E 98 green; SECURITY-REVIEW A2 fixed by the same migration; CI is blocked by a GitHub billing lock, so phases are verified locally; the security review fixes followed the same day: pgTAP 671, unit 238, E2E 98 green; see SECURITY-REVIEW-2026-12-25 §5)
- [ ] **Owner action:** Madhan sends a full question set, answer key and a student answer sheet for reference
- [ ] Phase 7: Hardening, load test, backups, runbook, UAT, launch

## Workstream B: Website redesign
- [!] Blocked on design direction. Full rebuild in `apps/web/` (old site stays in `legacy/` until cut-over).
- Open problem: presenting **six verticals** in the hero without overwhelming visitors.
  Idea to evaluate (not decided): group the six into three doors by audience:
  *Go abroad* (1 overseas degrees, 3 nursing abroad, 6 VFS academy) · *Study in India* (2 South India admissions) ·
  *Crack exams* (4 govt exams, 5 NEET/GATE). The hero shows the three doors, and each door leads to its vertical pages.
- Old hero brief (two tracks): `design/hero-mockup-prompt.md` (untracked, needs updating for six verticals).
- Cut-over: before merging `future` into `main`, repoint the live deploy's root directory to `legacy/` (see `legacy/CLAUDE.md`).
- Domain cut-over (later): when `apps/web` is ready, move `www` and the apex from the legacy Vercel project to `ace-web` (DECISIONS D15).
- [ ] A privacy page on `www`, needed before the exam app's Google sign-in goes public (check whether the old site has one; add it if not).

## Workstream C: Design system and design rules
- [x] Brand basics found in AceSlide (logo, colours, fonts, Instagram design system); applied to exam mockup v3. See DECISIONS D14.
- [ ] Turn the approved v3 look into `packages/ui` tokens and components (design-system skill), then the website's tokens.
- Goal: tokens (colour, type, spacing, radius), components, and **written rules for non-designers making posters and
  graphics with AI** (approved prompts, layouts, do/don't examples) so every product and poster stays consistent.
- Output: `packages/ui` (tokens + components) and `docs/design-system/`. The exam app's interim tokens get replaced by these.

## Deviations log
Record any change to a plan here: date · phase · what changed · why.
- 2026-12-10 · Phase 0 · Next.js 16 calls middleware `proxy.ts`; files follow the new name. · Framework rename.
- 2026-12-10 · Phase 0 · Cache Components (on in the Next 16 scaffold) is turned off and the root layout is `force-dynamic`. · CSP nonces need per-request rendering, and user data must never come from a shared cache.
- 2026-12-10 · Phase 0 · Supabase CLI 3.x writes `supabase/config.jsonc`, not `config.toml`. The `graphql_public` schema is not exposed. · New CLI format; GraphQL is unused.
- 2026-12-10 · Phase 0 · Fonts are the brand's (Inter, Source Serif 4, Barlow Condensed, Noto Sans Tamil), not Sora. · DECISIONS D14.
- 2026-12-10 · Phase 0 · `pnpm check` = lint + typecheck + unit tests; `pnpm check:full` adds pgTAP and E2E (they need Docker). · Lets `check` run on any machine before a commit; CI runs everything.
- 2026-12-10 · Phase 0 · shadcn/ui and `supabase-test-helpers` move to Phase 1, with the first real components and the first users. · Nothing in Phase 0 uses them, and shadcn's init rewrites the theme, which is better done once the tokens are in place.
- 2026-12-10 · Phase 0 · A first migration makes new tables and functions closed by default and creates the `private` schema; a pgTAP test guards it. · Fail closed from the first table.
- 2026-12-11 · Phase 1 · No shadcn/ui: controls are small brand components on native elements (`<dialog>`, `<select>`, buttons) in `src/components/ui`. · DECISIONS D17.
- 2026-12-11 · Phase 1 · pgTAP helpers are our own trimmed copy of basejump's `supabase-test-helpers` (`supabase/seeds/test_helpers.sql`, loaded on `db reset`), not the dbdev package. · No network install in CI, and production never gets the `tests` schema.
- 2026-12-11 · Phase 1 · `authenticated` has USAGE on `private` (only the policy helpers are executable; no table grants). The baseline test was changed to check exactly that. · RLS policies run as the caller and must call `private.me()` and friends (PLAN §6.5).
- 2026-12-11 · Phase 1 · A sign-in links to a people row only once its email is verified. · Security review: an unconfirmed email signup must not claim a pre-registered person.
- 2026-12-11 · Phase 1 · CSV upsert creates students and teachers only, adds batches without removing any, and never changes an existing person's role or status. Admins are made on the People page. · The last-admin and self-change guards stay in one place.
- 2026-12-11 · Phase 1 · Rejecting someone disables them with the admin's message; approving them later clears it. · The disabled page already shows the reason (ADM-16).
- 2026-12-11 · Phase 2 · Times used / last used show 0 / Never until Phase 3 adds `test_items`; `private.version_in_use()` returns false until then, so every edit replaces the draft. · The tables they read come in Phase 3; the functions are already the seams Phase 3 redefines.
- 2026-12-11 · Phase 2 · The import wizard calls `import_questions` from the browser with the signed-in session, not through a Server Action. · A 2,000-row Tamil file can exceed the 1 MB Server Action body limit; the RPC checks the caller and every row itself.
- 2026-12-11 · Phase 2 · Row rules are checked once, in the database (`private.normalise_question`); the browser only parses, maps legacy headers and enforces the 2,000-row / 5 MB limits. IMP-02 is therefore covered in pgTAP rather than unit tests. · One rulebook for the editor and the import.
- 2026-12-11 · Phase 2 · Fix carried from Phase 1: with `search_path = ''` citext's "=" is not visible, so name and email lookups were case-sensitive. Emails are now stored lower-cased (trigger) and names compare on `lower()`. · Found while testing the import; regression tests in `006_case_insensitive_names`.
- 2026-12-11 · Phase 2 · Images are written in markdown as `![](media:<uuid>.png)` and rendered through short-lived signed URLs; `private.can_view_media()` is staff-only until Phase 4 adds students in their own attempt. · Private bucket, no guessable names (PLAN §6.10).
- 2026-12-11 · Phase 3 · Every write to tests, sections, items and assignments goes through RPCs; the tables grant SELECT only. · Publish lock, checklist and audit live in one place; triggers enforce the lock against any path.
- 2026-12-11 · Phase 3 · `test_items` carries `question_id` beside `question_version_id` (composite FK) so one question appears once per test. · A unique constraint, not a check in code.
- 2026-12-11 · Phase 3 · Drafts follow each question's latest version; `publish_test` re-pins every item to the current version and freezes default marks into the items. `private.version_in_use()` is now true once any non-draft test pins a version. · Editing a question while building a test does what the teacher expects; published papers never change.
- 2026-12-11 · Phase 3 · Once a test has opened, its closing time can be extended but not shortened (`WINDOW_SHORTEN_LOCKED`); evaluation mode is locked once anyone starts (Phase 4 fills `test_has_attempts`). · Shortening a running window would cut students off mid-test.
- 2026-12-11 · Phase 3 · Preset values are the single source in `public.marking_presets()`: NEET +4/−1, SSC +2/−0.5, GATE +1/−⅓, TNPSC +1.5/0 with option E and −0.5 for blank, none +1/0. The TNPSC numbers are assumptions until the owner confirms them. · One table for the UI and the RPCs.
- 2026-12-11 · Phase 3 · Smart pick's "already seen by the assigned students" uses assignment overlap with other non-draft tests until attempts exist in Phase 4. · No attempts table yet.
- 2026-12-11 · Phase 3 · `datetime-local` values are read and written with a fixed +05:30 offset, never the device zone. · UI-05: a teacher abroad still schedules in IST.
- 2026-12-11 · Phase 4 · Added `student_test_overview` (instructions page) and `student_resume_attempt` (reopen by attempt id, never creates one) beside the PLAN's RPC table. · The instructions page and a refreshed or second device need them; neither returns anything the paper doesn't.
- 2026-12-11 · Phase 4 · Saving is correctness-blind and nothing is graded yet: the student RPCs never read `private.question_keys`; score columns stay null until Phase 5. · Keeps keys out of every student code path; grading lands with release.
- 2026-12-11 · Phase 4 · Expiry is finalised both lazily (any student RPC past deadline + 30 s grace auto-submits and reports the status) and by pg_cron every minute (`finalize-expired-attempts`). · Correct even if cron lags; no client can extend time.
- 2026-12-11 · Phase 4 · The session nonce lives in the tab's sessionStorage: a refresh keeps the session, another tab or device takes it over ("Opened elsewhere", Continue here). A duplicated tab copies the nonce, so both work until one saves after the other resumes. · No server-side tab identity; acceptable for v1.
- 2026-12-12 · Phase 5 · "Needs re-evaluation" is a column, `tests.needs_reevaluation`: key corrections, drop/bonus and reopening set it, `start_evaluation` clears it, and release is refused (`NOT_EVALUATED`) while it is set. · One flag the queue, the hub and the release guard all read.
- 2026-12-12 · Phase 5 · Key corrections are stored per test item in `private.test_item_key_overrides`, never on the question; a null key reverts to the question's. · The bank keeps its key; other tests are untouched (EVL-09).
- 2026-12-12 · Phase 5 · Drop/bonus changes the item's status on a published test through the publish-lock trigger only when the transaction sets `ace.item_status_change` and nothing but `status` differs. · The lock stays absolute for every other column; the guard uses `coalesce(…, '')` because a NULL setting silently skipped the raise (caught by TST-02).
- 2026-12-12 · Phase 5 · A teacher who neither owns nor teaches the test gets `NOT_FOUND`; pending and disabled people get `NOT_ACTIVE` (TEST-PLAN EVL-04 says `FORBIDDEN`). · Same codes as the Phase 3 RPCs; existence of other teachers' tests is not revealed.
- 2026-12-12 · Phase 5 · Result fixtures use new General Tamil "Result check" questions, not the maths seed questions. · Reusing the maths questions shifted Phase 3's pick and usage counts; seed-dependent counts in pgTAP 001, 004, 005, 007, 008 and 009 were updated for the 8 new questions and 4 new tests.
- 2026-12-15 · Phase 6 · Reports read first attempts only (`private.first_attempts`), like ranks; before evaluation every report returns submission counts only (RPT-08), and staff see scores once evaluated, before release. · Reports, ranks and the evaluation screen always agree; staff need the numbers to decide on release.
- 2026-12-15 · Phase 6 · No pass count tile: tests have no pass-mark field. · PLAN §8.7 says "if a pass mark is set"; adding the field means a builder change, so it waits for the owner to ask for it.
- 2026-12-15 · Phase 6 · Unreadable tests, students and batches give `NOT_FOUND` (TEST-PLAN RPT-03 says `FORBIDDEN` for t2 on T-OPEN); students get `FORBIDDEN`. · Same convention as Phase 5: existence is not revealed.
- 2026-12-15 · Phase 6 · Item analysis is its own page (`/t/tests/:id/report/items`); "check key?" links to the item on the evaluation screen, where key correction lives. Teachers who only teach the test see statistics but not keys. · One place to change keys; keys stay with the owner and admins as in Phase 5.
- 2026-12-15 · Phase 6 · The batch heatmap is students × topics (accuracy = correct ÷ answered), over the batch's evaluated tests; students with no evaluated answers are counted, not listed. · Shows who is weak where; a 50-row column of dashes hid the useful rows.
- 2026-12-15 · Phase 6 · A student report lists a teacher only the batches they share with the student. · Security review: a teacher must not learn a student's other courses.
- 2026-12-15 · Phase 6 · Smart pick's "already seen" = in an attempt by one of the test's assignees (any test), replacing Phase 3's assignment overlap; TST-11's fixture now writes attempts. · Carried from Phases 3–5.
- 2026-12-10 · Phases 0–3 · Owner's call: build several phases locally first; set up Vercel, hosted Supabase (staging/prod) and Google OAuth later, before the first staging test. · Faster iteration; infra is configured once the app is worth deploying. Phase acceptance meanwhile = local + CI green.
- 2026-12-25 · Phase 6b · Tests store `results_release_at`; null on a published exam means held (publish by hand). Holding results back clears it. Moving the close later shifts an unchanged publication time by the same amount. Seed tests have it cleared so their fixed states survive pg_cron. · DECISIONS D21: no manual evaluation step.
- 2026-12-25 · Tooling · `E2E_PORT` overrides Playwright's port 3100, and a second Supabase stack (project id `examalt`, ports 555xx) can run beside another local project. · Port 3100 and 5432x were taken by another app on this machine.
