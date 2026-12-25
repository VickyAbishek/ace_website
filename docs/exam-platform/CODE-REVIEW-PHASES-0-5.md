# Code Review: Exam Platform (Phases 0–5)

- **Scope reviewed:** Commits up through `152a52a` (`docs: Phase 5 status, decisions and evaluation notes`) across `apps/exam/` (migrations `20261210135100`–`20261211110100`, Next.js app, Server Actions, client attempt engine, pgTAP/E2E suites) and `packages/ui/`.
- **Note on concurrent work:** Phase 6 implementation (`20261212060000_reports.sql`, `011_reports.test.sql`, etc.) is actively in progress in the working tree; this review only inspects committed Phase 0–5 code and leaves all source/migration files untouched.
- **Methodology:** Static security & logic audit against `docs/exam-platform/PLAN.md` (§5, §6, §7, §10) and `docs/exam-platform/TEST-PLAN.md` (§3–§5). Tests were not executed as part of this review.

---

## Executive Summary

Overall, the Phase 0–5 architecture has strong security fundamentals:
- **Deny-by-default DB posture:** `20261210135100_baseline_deny_by_default.sql` revokes default privileges, `private` schema is excluded from PostgREST (`supabase/config.jsonc`), and all `SECURITY DEFINER` RPCs pin `set search_path = ''` and derive identity exclusively from `auth.uid()`.
- **Correctness-blind exam runtime:** Answer keys live in `private.question_keys` and `private.test_item_key_overrides`, student saves/submits never read keys, option IDs are random base62 strings, and the secret/service-role key is never used in `apps/exam/src/`.
- **Strong app-layer defenses:** `src/proxy.ts` issues a per-request CSP nonce, `next.config.ts` sets defensive headers, `safeNextPath` blocks open-redirect normalization tricks (`/\t/`, `/.//`), `RichText` puts `rehype-sanitize` in front of `rehype-katex` with `skipHtml`, and Server Actions re-check `actorFor(...)` and Zod schemas.

However, the review uncovered **7 concrete security/logical bugs** (1 answer/media leak vector, 2 evaluation/re-evaluation state bugs, 1 key-correction input coercion bug, 2 client/UI logic bugs, and 1 status/window edge case) plus **missing security test coverage** noted below.

---

## Findings

### 1. [Security — High] Explanation images are exposed to students during a live attempt
- **Where:**
  - `apps/exam/src/app/t/questions/actions.ts` (`saveQuestion`, lines 47–54)
  - `apps/exam/supabase/migrations/20261211100100_student_rpcs.sql` (`public.student_get_paper`, line 261)
  - `apps/exam/src/app/s/attempt/[id]/exam-screen.tsx` (`ExamScreen`, lines 66–78)
  - `apps/exam/supabase/migrations/20261211110000_evaluation_core.sql` (`private.can_view_media`, lines 103–114)
- **What happens:**
  1. `saveQuestion` calls `mediaNamesIn(...)` on `q.stem`, `q.stem_ta`, **`q.explanation`**, **`q.explanation_ta`**, and `q.options`, storing all extracted UUID filenames together in `question_versions.media`.
  2. During an active attempt, `student_get_paper` returns `'media', to_jsonb(v.media)` for every item on the paper, and `ExamScreen` calls `createSignedUrls(mediaNames, 60 * 60)` for all of them.
  3. `private.can_view_media(p_name)` permits `select` on `storage.objects` whenever `p_name = any (v.media)` and `a.status = 'in_progress'`.
- **Impact:** If a question contains a worked-solution diagram or answer image inside its **explanation** (which is supposed to stay hidden until `solutions_visible` per `PLAN.md` §6.14), the image UUID and signed URL are delivered to the student's browser during the live test, and `can_view_media` authorizes downloading it (even via `storage.from('question-media').list()`).
- **Recommended fix:**
  - Separate stem/option media from explanation media (e.g., store `explanation_media` separately or derive stem/option media in SQL/RPC), return only stem/option media in `student_get_paper`, and allow `explanation_media` in `private.can_view_media` only when `private.solutions_visible(a, t)` is true.

---

### 2. [Logic — High] Late/retake submissions after evaluation in teacher mode do not set `needs_reevaluation`
- **Where:**
  - `apps/exam/supabase/migrations/20261211110100_evaluation_rpcs.sql` (`private.mark_stale`, lines 77–82; `private.result_phase`, lines 8–20; `public.staff_dashboard`, lines 365–376; `public.student_submit`, lines 481–494)
  - `apps/exam/supabase/migrations/20261211110000_evaluation_core.sql` (`tests.needs_reevaluation`, line 8; `private.my_attempt`, lines 215–231; `private.finalize_expired`, lines 233–255)
- **What happens:**
  - `PLAN.md` §7 specified *"Needs re-evaluation is derived: a key, item status or attempt changed after `evaluated_at`."* Phase 5 replaced this with a stored boolean column `tests.needs_reevaluation`, updated only by `correct_item_key`, `set_item_status`, and `reopen_attempt`.
  - If a teacher evaluates (and optionally releases) a `teacher`-mode test, and later extends `closes_at` (`update_published_test`), adds assignees (`add_batch_ids`/`add_person_ids`), or grants `extra_attempts` / extended window via `set_person_override`, any student who subsequently starts and submits (or is auto-submitted by `finalize_expired` / `my_attempt`) leaves `tests.needs_reevaluation = false` and their attempt with `graded_at IS NULL`.
- **Impact:** Once the extended window closes, `private.result_phase(t)` returns `'released'` (or `'evaluated'`) instead of `'awaiting'`, `staff_dashboard()` does not show the test in *Needs your action*, and the student sees `"Awaiting results"` indefinitely until a teacher manually opens Evaluation and re-runs it.
- **Recommended fix:**
  - When `student_submit`, `private.my_attempt`, or `private.finalize_expired` closes an attempt (`submitted` / `auto_submitted`) on a `teacher`-mode test that already has `evaluated_at is not null`, set `needs_reevaluation = true` on `public.tests` (or include `exists (select 1 from public.attempts a where a.test_id = t.id and a.status <> 'in_progress' and a.graded_at is null)` in `result_phase`, `staff_dashboard`, and `release_results`).

---

### 3. [Logic / Data Integrity — High] Clearing numeric key bounds in Evaluation coerces `""` to `0`
- **Where:**
  - `apps/exam/src/app/t/tests/[id]/evaluate/actions.ts` (`keySchema`, lines 62–66)
  - `apps/exam/src/app/t/tests/[id]/evaluate/item-dialogs.tsx` (`KeyForm`, lines 48–62)
- **What happens:**
  - `keySchema` uses `z.object({ numeric_min: z.coerce.number().finite(), numeric_max: z.coerce.number().finite() })`.
  - In JavaScript, `Number('') === 0` and `Number('   ') === 0`. If a teacher clears one or both numeric inputs in `KeyForm` and submits, Zod coerces `""` to `0` instead of rejecting the empty input, saving `0` into `private.test_item_key_overrides`.
  - Converting through JS `number` also loses precision on high-precision decimals and accepts scientific notation (`1e5`), unlike `payload.ts` (`numberish`) and `private.parse_number`.
- **Impact:** Accidentally submitting with a cleared numeric box silently corrupts the test's answer key to `0` instead of showing a validation error.
- **Recommended fix:**
  - Replace `z.coerce.number().finite()` with a strict non-empty decimal string/number validator matching `payload.ts` (`^-?\d+(\.\d+)?$`), and pass the validated string or number to `correct_item_key` (where Postgres parses `numeric` losslessly).

---

### 4. [Logic — Medium] Key/status edits on `instant`-mode tests leave stale scores visible and don't appear in dashboard/Results queues
- **Where:**
  - `apps/exam/supabase/migrations/20261211110000_evaluation_core.sql` (`private.scores_visible`, lines 88–92)
  - `apps/exam/supabase/migrations/20261211110100_evaluation_rpcs.sql` (`private.result_phase`, lines 15–16; `public.staff_dashboard`, line 374; `public.correct_item_key`, line 169; `public.set_item_status`, line 200)
- **What happens:**
  - When a teacher fixes a key or marks an item `dropped`/`bonus` on an `instant`-mode test after students have submitted, `mark_stale` sets `tests.needs_reevaluation = true`.
  - However, `private.scores_visible` returns `true` for `evaluation_mode = 'instant'` regardless of `needs_reevaluation`, `private.result_phase` returns `'open'` or `'released'` (never `'awaiting'`), and `staff_dashboard()` filters `and t.evaluation_mode = 'teacher'`.
- **Impact:** Students continue seeing outdated scores, and the test never appears in *Needs your action* or the *Awaiting evaluation* tab of `/t/results` if the teacher navigates away before clicking *Re-evaluate*. (`PLAN.md` §7 also notes key corrections in instant mode could re-run evaluation automatically or surface the stale state.)
- **Recommended fix:**
  - Either run `private.evaluate_attempts(t.id, null)` when `t.evaluation_mode = 'instant'` inside `correct_item_key` / `set_item_status` (or surface `needs_reevaluation = true` in `staff_dashboard` and `result_phase` for `instant`-mode tests too).

---

### 5. [Logic — Medium] Offline `AnswerQueue` overwrites un-flushed `time_spent_ms`, and last question time is dropped on submit
- **Where:**
  - `apps/exam/src/lib/attempt/queue.ts` (`AnswerQueue.put`, lines 47–58)
  - `apps/exam/src/app/s/attempt/[id]/use-attempt.ts` (`change` & `recordTime`, lines 263–287; `flush` & `submit`, lines 130–137, 326–345)
  - `apps/exam/src/app/s/attempt/[id]/exam-screen.tsx` (lines 86–97, 281)
- **What happens:**
  1. The server adds `time_ms` incrementally (`aa.time_spent_ms + excluded.time_spent_ms` in `student_save_answers`, line 384). On the client, `AnswerQueue.put` replaces the existing queued `QueueEntry` for `item_id`. If `recordTime(A, 10000)` is queued (e.g., while offline or before the 1.5 s debounce fires) and the student quickly returns to Item A and changes an answer (`change(A, next, 0)`), the queued `time_ms: 10000` is overwritten with `0` and lost.
  2. `recordTime` is only called inside `go()` when switching questions—never when clicking *Save and finish* / *Submit*—so time spent on the final question before submitting is not recorded.
  3. If the student clicks *Submit* while a background `flush()` is `inFlight`, `flush()` immediately returns `false` (`if (... || inFlight.current ...) return (q?.size ?? 0) === 0`), causing `submit()` to show `"Some answers have not reached us yet"` instead of awaiting the active flush.
- **Recommended fix:**
  - Accumulate `time_ms` in `AnswerQueue.put` (`existing.payload.time_ms + payload.time_ms`) when replacing an un-acked entry for the same item, flush final question `enteredAt` time before submitting, and have `submit()` await any in-flight flush promise before checking `q.size`.

---

### 6. [Logic / UI — Medium] Tamil options in Student Result Review are not rendered via `RichText`
- **Where:** `apps/exam/src/app/s/(home)/results/[id]/review-list.tsx` (lines 77–81)
- **What happens:** English option text uses `<RichText inline mediaUrls={media}>{o.text}</RichText>`, while Tamil option text renders `{o.text_ta}` directly as plain text inside a `<span>` (unlike `question-panel.tsx` and `preview/page.tsx`, which both wrap `o.text_ta` in `<RichText>`).
- **Impact:** Tamil options containing KaTeX math (`$...$`) or markdown formatting display raw markup on the result review page.
- **Recommended fix:** Render `o.text_ta` with `<RichText inline mediaUrls={media} lang="ta">{o.text_ta}</RichText>`.

---

### 7. [Security / Logic — Medium-Low] `reopen_attempt` allows reopening on archived tests, and `extra_minutes` start-window asymmetry
- **Where:**
  - `apps/exam/supabase/migrations/20261211110100_evaluation_rpcs.sql` (`public.reopen_attempt`, lines 236–267)
  - `apps/exam/supabase/migrations/20261211100100_student_rpcs.sql` (`student_start_or_resume`, line 183; `student_test_state`, line 83; `private.attempt_deadline`, line 30)
  - `apps/exam/supabase/migrations/20261211110000_evaluation_core.sql` (`private.latest_close`, line 59; `private.evaluate_attempts`, line 168)
- **Details:**
  1. `reopen_attempt` does not check `t.status = 'published'`, and `student_resume_attempt` / `student_get_paper` / `student_save_answers` do not check `t.status = 'published'` either, so an attempt on an `archived` test can be reopened and edited.
  2. `private.attempt_deadline` and `private.latest_close` both compute effective close as `closes_at + extra_minutes`, whereas `student_start_or_resume` and `student_test_state` check `now() >= w.closes_at` without adding `w.extra_minutes` (intentional if `extra_minutes` is only extra writing time once started, but worth confirming since `latest_close` treats it as extending the closing window).
  3. In `evaluate_attempts`, `bonus` items award `g.marks` to everyone, but `is_correct` still records `false` (for wrong answers) or `null` (for blanks). Wrong guesses on a bonus question therefore still lower the student's `accuracy` (`n_correct / (n_correct + n_wrong)`).

---

## Minor / Hygiene Observations

1. **Batch member insert on archived batches (`apps/exam/src/app/a/batches/actions.ts`, `addMember`, lines 110–134):** Unlike `admin_approve` and `admin_upsert_people`, `addMember` does not check `archived_at is null` on the target batch before inserting into `batch_members`.
2. **Roll number case sensitivity mismatch (`apps/exam/supabase/migrations/20261211080300_citext_case_fixes.sql`, lines 80–84):** `admin_upsert_people` checks in-file duplicate roll numbers case-insensitively (`lower(v_roll)`), while the DB lookup and `people.roll_no` unique constraint are case-sensitive (`text unique`).
3. **Defensive `coalesce` on `test_items.marks` (`apps/exam/supabase/migrations/20261211110100_evaluation_rpcs.sql`, line 571):** `student_get_result` sums `i.marks` directly without `coalesce(i.marks, t.default_marks)`. Safe today only because `publish_test` freezes `marks`, unlike `evaluate_attempts` which uses `coalesce`.
4. **Media retry UX (`PLAN.md` §10):** `ExamScreen` (`exam-screen.tsx`) and `RichText` (`rich-text.tsx`) show `"Image not available"` if `createSignedUrls` fails or expires, without an inline retry button to re-sign URLs mid-exam.
5. **Security & Verification Gaps (from `TEST-PLAN.md` & `ROADMAP.md`):**
   - `apps/exam/tests/security/` (`SEC-01`..`SEC-14` hostile `supabase-js` integration suite: exhaustive table/RPC scan, `Accept-Profile: private`, oversized payload, `Cache-Control: private, no-store` header assertions) is not yet implemented.
   - `SEC-15` in `apps/exam/e2e/results.spec.ts` covers `T-CLOSED`, `T-EVALUATED`, and `T-RELEASED`, but not `T-INSTANT` during an open window (checking that score appears while explanations/keys remain absent).
   - `SEC-16` (HTTP byte-identical save-oracle check) and `SEC-18` (post-build `.next/static` grep for grading symbols/canaries) are not yet automated in CI.
   - `admin_anonymise` RPC exists and is tested in pgTAP, but has no admin UI button yet (already noted in `ROADMAP.md`).

---

## Recommended Priority Order

1. **Before UAT / Launch (Must Fix):**
   - Finding 1 (split stem/option media from explanation media so explanation images cannot be leaked/downloaded during an active test).
   - Finding 2 (mark `needs_reevaluation = true` when a student submits/auto-submits after `evaluated_at` in teacher mode).
   - Finding 3 (fix `keySchema` in `evaluate/actions.ts` so empty numeric fields aren't coerced to `0`).
2. **Before or during Phase 6–7 Polish:**
   - Finding 4 (handle `needs_reevaluation` / auto-reevaluate for `instant`-mode tests).
   - Finding 5 (preserve queued `time_ms` in `AnswerQueue.put`, record final question time on submit, await in-flight flush).
   - Finding 6 (render `o.text_ta` via `<RichText>` in `review-list.tsx`).
   - Finding 7 (`t.status = 'published'` check in `reopen_attempt`, confirm `extra_minutes` window rule and bonus `accuracy` handling).
3. **Phase 7 Hardening:**
   - Implement `apps/exam/tests/security/` (`SEC-01`–`SEC-14`), expand `SEC-15` to `T-INSTANT`, and add `SEC-16` / `SEC-18` checks to CI.
