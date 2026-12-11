# Exam platform: test plan

Each test case has an id (`AREA-NN`) and a layer: **DB** = pgTAP in `apps/exam/supabase/tests` · **SEC** = hostile-client integration test
(supabase-js with a real JWT against the local stack) in `apps/exam/tests/security` · **U** = Vitest unit/component test · **E2E** = Playwright.
Put the id in the test name (`it('ATT-07 rejects saves after grace', …)`) so coverage can be grepped.
**A phase is not done until every case for its areas passes.** You may add cases; do not remove them.

## 1. Layers and tools
| Layer | Tool | What it proves |
|---|---|---|
| DB | pgTAP + `supabase-test-helpers` (`tests.create_supabase_user`, `tests.authenticate_as`) | RLS, RPC rules, grading maths, constraints, triggers |
| SEC | Vitest + supabase-js, local stack | A real client with a stolen or edited request still cannot do forbidden things |
| U | Vitest + Testing Library | CSV parsing and validation, timer maths, numeric parsing, offline queue, markdown sanitising, components |
| E2E | Playwright (Chromium desktop, Pixel 7 emulation, WebKit iPhone 14) + axe | Real flows per role, network loss, refresh, multi-tab, accessibility |
| Load | k6 against staging | Concurrency at the end of a live mock |

**Time-dependent DB tests** do not fake the clock in production code. They set `opens_at`, `closes_at` and `deadline_at` relative to `now()` as a superuser
inside the test transaction (for example `deadline_at = now() - interval '31 seconds'`).
**E2E** runs against `next build && next start` (not `next dev`) with the local Supabase stack. **E2E logins** use the local email/password provider and seeded accounts, saved as a `storageState` per role in a global setup.
The Google button is checked only for its redirect URL; a real Google login is covered by UAT.

## 2. Seed fixtures (`supabase/seed.sql` plus a test helper that mirrors it)
People: `admin.a`, `admin.b` (admin) · `teacher.t1` (batch B1), `teacher.t2` (batch B2) · `student.s1`, `student.s2` (B1), `student.s3` (B2),
`student.s4` (no batch; assigned directly to T-OPEN) · `pending.p1` (signed in, unknown) · `disabled.d1` (student in B1, disabled) ·
`prereg.r1` (people row, never signed in).
Categories: `TNPSC Group 4`, `SSC CGL` (B1 → TNPSC Group 4, B2 → SSC CGL). Content: subjects Maths and General Tamil; 30 questions owned by t1 (10 single, 10 multiple, 10 numeric; some in Tamil, some with images); 5 owned by t2.
Tests (owner t1, assigned to B1 unless noted): `T-DRAFT` · `T-UPCOMING` (opens in 1 day) · `T-OPEN` (opens −1 h, closes +2 h, 30 min, s4 assigned directly) ·
`T-CLOSED` (closed, submitted attempts, **not evaluated**) · `T-EVALUATED` (evaluated, not released) · `T-RELEASED` (evaluated and released, attempts by s1 and s2) ·
`T-INSTANT` (instant mode, open) · `T-TNPSC` (open, "Answer not known" option on, blank penalty 0.5) · `T-PRACTICE` (practice mode) · `T-B2` (owner t2, assigned to B2).
**Canaries:** every seeded explanation contains `CANARY-EXPL-<id>`; numeric keys use the unusual range `7777.777–7777.778`; option ids are known to the tests.
Leak tests search every student-facing payload for these.

## 3. Permission matrix (DB + SEC; each cell is at least one test)
✅ allowed · ❌ denied (error, or zero rows) · "own" = their own record, or a test assigned to them / one they teach.

| Action | anon | pending | disabled | student | teacher | admin |
|---|---|---|---|---|---|---|
| Read own `people` row | ❌ | ✅ | ❌ | ✅ | ✅ | ✅ |
| Read other people | ❌ | ❌ | ❌ | ❌ | batch-mates only | ✅ |
| Change any `role`/`status` directly (UPDATE) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ (RPC only) |
| `admin_*` RPCs | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| Read `questions`/`question_versions` | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| Read `private.*` (any route) | ❌ | ❌ | ❌ | ❌ | ❌ (RPC only) | ❌ (RPC only) |
| Create question / version | ❌ | ❌ | ❌ | ❌ | own | ✅ |
| Read tests table | ❌ | ❌ | ❌ | ❌ | own/teaches | ✅ |
| Edit a draft test | ❌ | ❌ | ❌ | ❌ | owner | ✅ |
| Change items of a published test | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `student_dashboard` | ❌ | ❌ | ❌ | ✅ (own) | ❌ | ❌ |
| Start an assigned open test | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ |
| Start an unassigned / draft / closed test | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Read or save another person's attempt | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Read attempts and answers (table) | ❌ | ❌ | ❌ | ❌ | teaches | ✅ |
| Get own result before release | — | — | — | ❌ score hidden | — | — |
| Start evaluation, correct key, release | ❌ | ❌ | ❌ | ❌ | owner | ✅ |
| Any evaluation, preview or question-edit RPC | ❌ | ❌ | ❌ | ❌ | per role | ✅ |
| Reports | ❌ | ❌ | ❌ | own result only | own/teaches | ✅ |
| Upload media | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| Read media | ❌ | ❌ | ❌ | only during own attempt or after solutions are visible | ✅ | ✅ |
| Read `audit_log` | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |

## 4. Test catalogue

### AUTH: sign-in, linking, status (Phase 1)
- AUTH-01 DB: a first login whose email matches a pre-registered person links `auth_user_id` and sets `last_login_at`.
- AUTH-02 DB: a first login with an unknown email creates `pending/student` using the Google name.
- AUTH-03 DB: email match ignores case and whitespace (`  S1@Test.com `).
- AUTH-04 DB: a login whose email is already linked to another auth user creates nothing and writes a `LOGIN_CONFLICT` audit row.
- AUTH-05 DB: the link trigger never raises (force an internal error; the auth insert still succeeds).
- AUTH-06 DB: a disabled person with a valid JWT reads zero rows everywhere and every RPC returns `NOT_ACTIVE`.
- AUTH-07 DB: a pending person can read only their own row.
- AUTH-08 E2E: student, teacher and admin each land on their home (`/s`, `/t`, `/a`); typing another role's URL redirects to their own home.
- AUTH-09 E2E: pending → waiting page; after an admin approves, the page moves on within 30 s with no re-login.
- AUTH-10 E2E: disabling a signed-in student → their next action shows the disabled page.
- AUTH-11 E2E: sign-out clears the session and the query cache (Back does not show cached data).
- AUTH-12 U: the Google button calls `signInWithOAuth` with the right `redirectTo`.
- AUTH-13 DB: `anon` has no grants on any table and cannot execute any RPC except `ping`.

### ADM: people, roles, batches, taxonomy, audit (Phase 1)
- ADM-01 DB: an admin approves a pending person with a role and batches → active, members added, audited.
- ADM-02 DB: `admin_set_role` refuses to demote the last active admin; it also refuses self-demotion and self-disable.
- ADM-03 DB: teachers and students calling any `admin_*` RPC → `FORBIDDEN`.
- ADM-04 DB: a direct `UPDATE people SET role='admin'` by a student or teacher fails (column privileges) even on their own row.
- ADM-05 DB: `admin_upsert_people` dry run returns per-row errors: bad email, duplicate in the file, unknown batch, invalid role, roll number taken.
- ADM-06 DB: an upsert commit is all-or-nothing (one bad row → nothing written) and idempotent (rerunning it changes nothing).
- ADM-07 DB: an upsert of an existing email updates name, roll number and batches but never `auth_user_id`.
- ADM-08 DB: a teacher reads only people who share a batch with them.
- ADM-09 DB: batch archive hides the batch from pickers; existing assignments still work.
- ADM-10 DB: every admin mutation writes exactly one audit row with actor, entity and details.
- ADM-11 DB: `audit_log` cannot be updated or deleted by anyone through the API.
- ADM-12 E2E: an admin bulk-imports 50 students from CSV, sees the preview with 2 errors, fixes them, and commits.
- ADM-13 DB: `admin_anonymise` scrubs PII and keeps the attempts; the report shows "Removed user".
- ADM-15 DB: no public function has a parameter that names the acting user (`admin_id`, `actor_id`, `user_id` as identity): a `pg_proc` scan fails the build if one appears. Passing another admin's id anywhere grants nothing.
- ADM-16 E2E: an admin rejects a pending user with a reason → that user's page shows the reason; approving later clears it.
- ADM-14 DB: exam categories, subjects and topics: admin-only writes; staff read; archiving one that is in use keeps the links but hides it from pickers; duplicate names are rejected.

### QB: question bank (Phase 2)
- QB-01 DB: `create_question` writes the question, version 1 and the key atomically (a bad key rolls back everything).
- QB-02 DB: key constraints: single needs exactly 1 correct; multiple needs ≥ 1; numeric needs min ≤ max; option ids must exist; 2–6 options.
- QB-03 DB: `question_versions` rows cannot be updated or deleted (trigger) by anyone, admin included.
- QB-04 DB: editing a question used in any test creates version n+1; the test still points to version n.
- QB-05 DB: editing an unused question replaces its draft version (no version sprawl).
- QB-06 DB: teacher t2 cannot version t1's question; the duplicate RPC creates a t2-owned copy.
- QB-07 DB / SEC: students cannot select questions, versions or keys through any route (table, RPC, embedded select).
- QB-08 DB: archive hides the question from the bank but keeps it in existing tests.
- QB-09 U: markdown renderer: `<script>`, `<img onerror>`, `javascript:` links and raw HTML are inert; KaTeX renders `$x^2$` and `$$\frac{a}{b}$$`.
- QB-10 U: Tamil text renders with the Tamil font and no tofu (snapshot of a glyph-width check).
- QB-11 DB: storage: a teacher uploads a PNG; a non-image MIME type or more than 1 MB is rejected.
- QB-12 E2E: create one question of each type with maths and an image, search for it, filter, edit (new version shown), duplicate as t2, archive.
- QB-13 DB: search finds a stem substring (Tamil included); filters combine with AND.
- QB-15 DB/U: bilingual: English is required and Tamil optional per field; a partial translation falls back to English per field and is flagged "partial" in the bank; the editor previews both languages.
- QB-16 DB: deleting a question, version or test item that any attempt references fails (FK `RESTRICT`); archive works.
- QB-14 DB: a question can belong to several categories; filtering by category works; the import `categories` column (`;`-separated) rejects unknown names.

### IMP: question import (Phase 2)
- IMP-01 U: parser handles a UTF-8 BOM, CRLF, quoted commas and newlines, blank trailing rows, and an XLSX first sheet with formulas (uses computed values).
- IMP-02 U: row validation: unknown type, missing stem, fewer than 2 options, `correct` that refers to an empty option, `A;C` on a single-correct question, numeric min > max, decimal comma `0,5` → error "use a dot".
- IMP-03 U: refuses more than 2,000 rows or more than 5 MB with a clear message before any upload.
- IMP-04 DB: dry run writes nothing; commit is all-or-nothing; `import_jobs` holds the report.
- IMP-05 DB: duplicate detection: the same stem and options with different whitespace or case → warning naming the existing question id.
- IMP-06 DB: unknown subject or topic → error (no silent creation) unless "create missing topics" is ticked by an admin.
- IMP-07 E2E: the template downloads; importing the sample file yields N questions; import a file with 3 bad rows, fix them, re-import.
- IMP-09 U/DB: a file using the **2025 legacy headers** (`question_text_english`, `option_a_tamil`, `correct_option`, …) imports correctly; file-level defaults (category, subject, type) fill blank cells; row values override them.
- IMP-08 Perf: 2,000 mixed Tamil/English rows: parse + dry run + commit < 30 s locally.

### TST: test builder and assignment (Phase 3)
- TST-01 DB: `publish_test` blocks with a listed reason for each of: no items, missing key, closes ≤ opens, no assignment, exam mode with no duration, archived question in the test.
- TST-02 DB: after publish, insert, update or delete on `test_items` or `test_sections` fails for everyone (the RPC path too).
- TST-03 DB: `update_published_test` allows extending `closes_at` and adding assignments; refuses shortening the window below now, removing assignments, or changing marks.
- TST-04 DB: a teacher cannot edit another teacher's draft test; an admin can.
- TST-05 DB: marking presets fill marks and negatives; per-item overrides win.
- TST-06 DB: an assignment must target exactly one of batch or person; duplicates are rejected.
- TST-07 DB: `preview_test` returns the paper without keys and creates no attempt.
- TST-08 U: auto-pick picks N distinct questions matching the filters; if too few match, it shows how many are available.
- TST-09 E2E: build a two-section test from the bank, set the GATE preset, assign B1 and s4, publish, preview as a student, see the lock banner.
- TST-11 DB: smart pick: with "avoid last N days" and "avoid seen by assigned students" it returns no excluded question while enough remain; when short, it fills with the least recently used and reports the repeat count.
- TST-10 DB: `set_person_override` gives extra minutes, a custom window and extra attempts that apply only to that person.

### ATT: taking a test (Phase 4)
- ATT-01 DB: start succeeds for an assigned student in the window: shuffled orders are persisted, the deadline is correct, and the nonce is set.
- ATT-02 DB: start fails with a coded error: unassigned (`NOT_ASSIGNED`), draft or archived (`NOT_AVAILABLE`), before open (`NOT_OPEN`), after close (`CLOSED`), past the late-entry cutoff (`LATE_ENTRY_CLOSED`), no attempts left (`NO_ATTEMPTS_LEFT`), disabled (`NOT_ACTIVE`).
- ATT-03 DB: calling start again during an attempt resumes the same attempt (no second row) and rotates the nonce.
- ATT-04 DB: a deadline when starting 10 min before close on a 30-min test = close; an override with extra minutes is honoured.
- ATT-05 DB: `student_get_paper` never contains `correct_option_ids`, `numeric_min/max` or the explanation (assert on the JSON keys, recursively).
- ATT-06 DB: save with an old nonce → `SESSION_REPLACED`; another person's attempt → `NOT_FOUND` (not `FORBIDDEN`: do not confirm it exists).
- ATT-07 DB: save at deadline + 29 s is accepted; at + 31 s it is rejected with `DEADLINE_PASSED`.
- ATT-08 DB: save validation: an option id not in the item, two options on a single-correct question, a non-numeric value on a numeric question, an item from another test, more than 50 answers per call, oversized payload → rejected for that item only, with a reason.
- ATT-09 DB: clearing an answer (null selection) removes it from scoring; marked-for-review with an answer counts and without one does not.
- ATT-10 DB: submit is idempotent; submit after the deadline → `auto_submitted` with answers up to the grace; a concurrent submit and cron finalise give one consistent end state.
- ATT-11 DB: `finalize_expired` closes and grades every expired in-progress attempt; any student RPC lazily finalises its own expired attempt.
- ATT-12 DB: a student removed from the batch mid-attempt can still save and submit; cannot start a new attempt.
- ATT-13 DB: `student_log_events` rejects unknown kinds and more than 50 per call; events from an old nonce are rejected.
- ATT-14 U: the timer uses the server offset (a device clock off by +7 min still shows the right remaining time); it turns amber and red at the thresholds.
- ATT-15 U: offline queue: answers made offline persist in IndexedDB, survive a reload, flush in order on `online`, keep the latest value per item, and are dropped once acknowledged.
- ATT-16 E2E: full happy path for s1 on T-OPEN: instructions → answer 10 → mark 2 for review → palette states correct → submit dialog counts → submitted page.
- ATT-17 E2E: refresh mid-test → same question, answers and remaining time (±2 s).
- ATT-18 E2E: go offline (Playwright `context.setOffline`) → answer 3 → the pill shows "Offline: 3 waiting" → back online → "Saved"; the server holds all 3.
- ATT-19 E2E: open the attempt in a second context → the first shows "Opened elsewhere" → *Continue here* takes the session back.
- ATT-20 E2E: let the timer reach 0 (a 1-min test) → auto-submit → results page per policy.
- ATT-21 E2E: on Pixel 7 emulation the palette bottom sheet and all buttons are ≥ 44 px; a 200-question test scrolls the palette smoothly (no long tasks > 200 ms at 4× CPU throttle).
- ATT-22 E2E: copy and context menu are blocked on the exam screen; tab switch logs `focus_lost` (visible in the teacher report).
- ATT-23 E2E: closing the tab with unsynced answers triggers the before-unload warning.
- ATT-24 DB: practice mode allows unlimited attempts with no timer if the duration is null.
- ATT-25 DB: on a test with "Answer not known": saving `not_known` together with a selection is rejected; it is allowed only on single-correct items; the paper's option E is last and never shuffled.
- ATT-27 E2E: the language switch shows Tamil where present and English otherwise, starts from the student's preference, and never changes the saved answer when flipped; *Go to first unanswered* and *Go to first marked* jump correctly.
- ATT-26 E2E: on T-TNPSC, E "Answer not known" shows on single-correct items; choosing it marks the palette as answered; the submit dialog warns "N blank × −0.5".

### EVL: evaluation (Phase 5)
- EVL-01 DB: teacher mode: after submit and auto-submit, `score`, `n_*`, `graded_at`, `is_correct` and `marks_awarded` are all NULL; no grading function ran.
- EVL-02 DB: `start_evaluation` before `latest_close` → `TEST_NOT_CLOSED` (includes a person override and a reopened attempt that extend the close).
- EVL-03 DB: `start_evaluation` finalises any expired in-progress attempt first, then grades every completed attempt in one transaction.
- EVL-04 DB: `start_evaluation` by a student, a pending or disabled user, or a non-owner teacher → `FORBIDDEN`; by the owner or an admin → OK, audited with a summary.
- EVL-05 DB: two concurrent `start_evaluation` calls are serialised (advisory lock) and leave an identical end state; `evaluation_runs` = 2.
- EVL-06 DB: table-driven grading: for each type × {correct, wrong, blank} × {negative 0, 0.25, 1/3} the marks match expectations (3 dp).
- EVL-07 DB: multi-correct: an exact set is correct; a subset, superset, none or all-when-wrong are wrong (all-or-nothing).
- EVL-08 DB: numeric: the boundaries min and max are inclusive; negatives; min = max exact match.
- EVL-09 DB: a dropped item is excluded from score and `max_score`; a bonus item gives full marks to everyone, blanks included.
- EVL-10 DB: `correct_item_key` → the test is flagged "needs re-evaluation"; re-running changes the affected scores only; deltas audited; the version key is untouched.
- EVL-11 DB: ranks: ties share a rank (1, 2, 2, 4); only first attempts are ranked; percentile maths; a single participant gets 100.
- EVL-12 DB: a negative total score is stored and shown as is. Re-evaluation is idempotent.
- EVL-13 DB: instant mode: submit evaluates only that attempt; its score is visible at once; solutions stay hidden until `latest_close`.
- EVL-14 DB: an attempt reopened after evaluation → "needs re-evaluation"; `release_results` → `NOT_EVALUATED`; if already released, that student sees "awaiting results" until re-run.
- EVL-15 DB: `evaluation_mode` cannot be changed once any attempt exists.
- EVL-16 E2E: the teacher sees *Start evaluation* disabled with a reason during the window, enabled after close; evaluates, sees flags, fixes a key, re-evaluates, then releases.
- EVL-17 Perf: evaluating 300 attempts × 200 items takes < 10 s on staging.
- EVL-18 DB: TNPSC rules: "Answer not known" → 0; blank → −`blank_penalty`; wrong → −`negative_marks`; correct → `marks` (table-driven, 3 dp).
- EVL-19 E2E: the staff dashboard's **Needs your action** lists T-CLOSED (awaiting evaluation) and T-EVALUATED (awaiting release); each item disappears after the action; a teacher sees only their own and their batches' tests.

### REL: result visibility (Phase 5)
- REL-01 DB: teacher mode: after evaluation but before `release_results`, the student sees only "awaiting results" (no score, rank or answers).
- REL-02 DB: `release_results` before evaluation → `NOT_EVALUATED`; after it, scores are visible; `unrelease_results` hides them again.
- REL-03 DB: solutions appear only when released **and** now > `latest_close` **and** `solutions_visible` is on; turning the toggle off hides them.
- REL-04 DB: an extension (via `closes_at` or a person override) in instant mode, after some students finished → their solutions are hidden again until the new latest close.
- REL-05 DB / SEC: before visibility, no route exposes `score`, `is_correct`, `marks_awarded` or keys to the student.
- REL-06 DB: media for a test is readable by the student only during their attempt or after solutions are visible.
- REL-07 E2E: s1 sees a T-RELEASED result with rank, sections and per-question review; s2 sees only their own.
- REL-08 DB: practice mode (forced instant) shows solutions right after each submit.

### RPT: reports (Phase 6)
- RPT-01 DB: test report numbers (average, median, highest, counts) match a hand-computed fixture.
- RPT-02 DB: item analysis: % correct, % skipped, option distribution and discrimination index match the fixture; low or negative items are flagged.
- RPT-03 DB: a teacher sees reports for their own tests and their batches' tests only; t2 gets `FORBIDDEN` for T-OPEN.
- RPT-04 DB: a student report and a batch report aggregate across tests correctly; anonymised people are shown as "Removed user".
- RPT-05 U: CSV export escapes commas, quotes and newlines and keeps Tamil text (UTF-8 BOM for Excel).
- RPT-06 E2E: empty states: a test with zero attempts and a batch with no tests.
- RPT-07 Perf: 300 attempts × 200 items → each report RPC < 2 s on staging.
- RPT-08 DB: before evaluation, report RPCs return only submission counts (no scores or item statistics); `test_live_status` never includes scores.

### UI-wide (every phase)
- UI-01 E2E: axe shows no serious or critical violations on every route.
- UI-02 E2E: keyboard only: the exam can be taken end to end (Tab, Enter, Space, number keys for options).
- UI-03 E2E: screenshots at 390 px and 1440 px for every primary screen (visual baseline).
- UI-04 U: every RPC error code maps to a friendly message; an unknown code shows a generic one plus a support phone.
- UI-05 E2E: all times display in IST when the browser zone is `America/New_York`.

## 5. Security and abuse tests (SEC, run in CI)
Use a real student JWT with supabase-js and call the API exactly as an attacker with DevTools would:
- SEC-01: `from('<every table>').select('*')` → zero rows or an error for each table (a generated list; the test fails if a new table is missing from the list).
- SEC-02: `rpc('<every staff/admin RPC>')` → `FORBIDDEN` (generated from `pg_proc`; same "no new function left out" rule).
- SEC-03: `from('people').update({ role: 'admin' }).eq('id', me)` → error.
- SEC-04: PostgREST access to the `private` schema (`Accept-Profile: private`) → rejected.
- SEC-05: save to another student's attempt with their attempt id (leaked) → `NOT_FOUND`.
- SEC-06: replay an old nonce after a takeover → `SESSION_REPLACED`.
- SEC-07: SQL-looking and XSS strings in every text input (name, stem, CSV cells) are stored literally and render inert.
- SEC-08: oversized JSON (1 MB answers payload) → rejected quickly; there is no unbounded loop.
- SEC-09: a pending user's JWT gets nothing (same lists as SEC-01 and SEC-02).
- SEC-10: storage: list or download from `question-media` as a student with no active attempt → denied.
- SEC-11: the `anon` key with no JWT → no data from any table or RPC except `ping`.
- SEC-12 (manual, Phase 7): the launch checklist SQL queries in PLAN §11 return clean results on prod.
- SEC-13: Server Actions are public POST endpoints. Invoke each staff/admin action directly with a student session cookie (and with none) →
  refused by the action's own role check **and** by RLS underneath. Every action re-validates its input with zod (a malformed payload → 400, no partial writes).
- SEC-15 **Answer leak, network:** Playwright records **every** response body (HTML, RSC payload, JSON, JS chunks) while s1 does the full journey on
  T-CLOSED, T-EVALUATED and T-INSTANT (dashboard → instructions → attempt → saves → submit → result). Fails if any canary appears in **any** body,
  or if a **data** payload (HTML, RSC, JSON) contains any of the keys `correct_option_ids`, `numeric_min`, `numeric_max`, `explanation`, `is_correct`,
  `marks_awarded` or `score` (JS chunks are excluded from the field-name check, since shared code may legitimately mention those names).
  Positive control: on T-RELEASED after `latest_close`, the explanation canary **does** appear.
- SEC-16 **Answer check, oracle:** save the correct and a wrong option for the same item (and for numeric, values inside and outside the range).
  The response bodies are byte-identical apart from ids and timestamps, with the same status code. Submit responses are identical too.
- SEC-17 **Evaluation is not callable:** a student JWT calling `start_evaluation`, `preview_test`, `get_question_for_edit`, `report_*`, `test_live_status`
  or `rpc` against any `private.*` name → `FORBIDDEN` or not found.
- SEC-18 **No grading code in the client:** after `next build`, grep `.next/static` for canary strings and for the grading SQL function names → none.
  (A JavaScript lint rule also forbids any scoring helper in `src/`.)
- SEC-19 **Paper minimality:** the JSON returned by `student_get_paper` has exactly these keys: top level `{test, attempt, sections, items, saved, server_now}`; each item `{id, section_id, type, stem, stem_ta, options, media, marks, negative_marks}`; each option `{id, text, text_ta}`. Option E ("Answer not known") is `test.answer_not_known_option` plus a `not_known` flag on the saved answer, never an option row. No key, explanation, grading or classification field appears anywhere in the response.
  Any extra key fails the test, so new columns cannot leak by accident.
- SEC-20: CI query: every table in `public` and `private` has `relrowsecurity = true`, and no policy uses `USING (true)` for `authenticated` on a content table. The build fails otherwise (the 2025 app shipped with RLS disabled).
- SEC-21: gitleaks runs on every push and as a pre-commit hook; no `.env*` file except `*.example` is tracked; the app source contains no reference to a secret/service-role key.
- SEC-14: no user-specific page or route handler response is cached (`Cache-Control: private, no-store`); student A never sees student B's page after a shared-device sign-out.

## 6. Load test (Phase 7, staging)
k6 scenario: 300 virtual students start one test within 2 minutes, save one answer every 15–25 s for 30 minutes, and 80% submit in the last 60 s
while the rest are auto-submitted by cron. **Pass:** p95 save < 500 ms, p95 submit < 1.5 s, 0 lost answers (compare the server with the k6 log),
error rate < 0.1%, and cron finalises all stragglers within 90 s. Record the results in the ROADMAP; if they fail, raise the Supabase upgrade before launch.

## 7. UAT script (humans, real devices, Phase 7)
Devices: a cheap Android phone on Chrome (throttle to slow 3G once), an iPhone on Safari, a laptop on Chrome. Real Google accounts.
- **Admin:** bootstrap login → pre-register 5 students and 1 teacher by CSV → approve 1 pending → create a batch → demote, then restore the teacher → check the audit log.
- **Teacher:** import 20 questions (with Tamil and maths) → build a 2-section test with negative marking → assign → preview → publish →
  watch live attempts (no scores visible yet) → after close click **Start evaluation** → read the item analysis → correct one key → re-evaluate →
  **Release results** → export CSV. Also run one test in instant mode.
- **Student:** with DevTools open, try to find the answers during a test (network tab, page source) and report anything found → sign in → see only assigned tests → take a test with airplane mode on for 1 minute in the middle → switch devices mid-test →
  let the timer run out on a second test → see the results only when released → review the solutions.
Sign-off: each role's owner ticks the checklist in `docs/ROADMAP.md`.

## 8. CI gates
On every PR to `future` or `main`: lint · typecheck · U · DB · SEC · build · E2E (Chromium + Pixel 7) · axe · generated types unchanged.
Nightly: the full E2E browser matrix, including WebKit. Merges are blocked on red.
