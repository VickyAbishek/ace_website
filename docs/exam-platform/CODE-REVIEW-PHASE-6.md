# Code Review: Exam Platform (Phase 6 Changes)

- **Scope reviewed:** Commits `152a52a..5a3cdc1` (`1bd7351`, `2d9a406`, `255d930`, `5a3cdc1`) across `apps/exam/` (`20261212060000_reports.sql`, `011_reports.test.sql`, `001_identity_access.test.sql`, `008_test_builder.test.sql`, report queries/CSV/UI/export route, `e2e/reports.spec.ts`) and `docs/`.
- **Previous review:** [CODE-REVIEW-PHASES-0-5.md](./CODE-REVIEW-PHASES-0-5.md) (baseline through `152a52a`).
- **Methodology:** Static security, privacy, and logic audit against `docs/exam-platform/PLAN.md` (§6, §7, §8.7) and `docs/exam-platform/TEST-PLAN.md` (RPT-01..08, SEC-17). Tests were not executed during this review.

---

## Executive Summary

Phase 6's reporting and smart-pick changes are well-structured and maintain the repo's database-first security boundaries:
- **Access control & existence hiding (`RPT-03`, `SEC-17`):** All five new RPCs (`report_test`, `report_items`, `report_person`, `report_batch`, `find_students`) are `SECURITY DEFINER` with `set search_path = ''`, call `private.require_staff()` first, enforce `private.can_read_test` / `private.can_read_person` / batch membership, return `NOT_FOUND` for unreadable IDs to other teachers, and return `FORBIDDEN` to students.
- **Pre-evaluation secrecy (`RPT-08`):** Before `private.report_ready(t)` is true, `report_test`, `report_items`, and `/t/tests/[id]/report/export` return only submission counts (no scores, distributions, or item stats), and `report_items` gates `key` behind `v_edit := t.owner_id = private.me() or private.is_admin()`.
- **Cross-batch isolation:** `report_person` and `find_students` restrict returned `batches` to `private.is_admin() or bm.batch_id in (select private.my_batch_ids())`.
- **CSV export security (`D19`, `RPT-05`):** `/t/tests/[id]/report/export/route.ts` verifies `actorFor('staff')` and delegates to `report_test` as the signed-in user, sets `Cache-Control: private, no-store`, slugs filenames safely (`[a-z0-9-]`), includes a UTF-8 BOM, and prefixes text cells starting with `= + - @ \t \r` with `'` while preserving numeric cells as numbers.
- **Phase 5 carried items resolved:** `find_students` + `/t/people/[id]` student lookup is implemented, and `public.pick_questions` (`avoid_seen`) now checks real `public.attempts` (`att.item_order`) rather than assignment overlap.

This scan found **4 Phase 6-specific issues** (2 medium logic/count bugs, 1 low PII minimization issue, and minor UI/edge-case gaps). In addition, **all 7 findings from Phases 0–5 remain unresolved** in `5a3cdc1`.

---

## Phase 6 Findings

### 1. [Logic — Medium] Scheduled tests archived before opening appear as `missed` in `report_person`
- **Where:** `apps/exam/supabase/migrations/20261212060000_reports.sql` (`public.report_person`, lines 261–264)
- **What happens:**
  ```sql
  where t.status <> 'draft' and private.can_read_test(t.id)
    and (exists (select 1 from public.attempts a where a.test_id = t.id and a.person_id = p.id)
         or (t.mode = 'exam' and private.is_assigned(t.id, p.id)
             and (select w.closes_at from private.effective_window(t.id, p.id) w) < now()))
  ```
  `set_test_archived` allows archiving a `scheduled` test (`private.test_phase(t) = 'scheduled'`). If an exam is archived before it ever runs and its `closes_at` later passes, `report_person` still matches the `or (t.mode = 'exam' ...)` branch and lists that cancelled/archived test as `state = 'missed'` for every assigned student.
- **Recommended fix:** Require `t.status = 'published'` for the `missed` branch (`or (t.status = 'published' and t.mode = 'exam' and ...)`), while keeping `t.status <> 'draft'` for tests where the student actually has an attempt.

---

### 2. [Logic — Medium] `report_batch` student count (`batch.students`) is inflated by disabled/anonymised former students from unrelated tests
- **Where:**
  - `apps/exam/supabase/migrations/20261212060000_reports.sql` (`public.report_batch`, lines 298–301 & 317–318)
  - `apps/exam/src/app/t/batches/[id]/page.tsx` (line 88)
- **What happens:**
  `v_members` selects batch members where `p.status = 'active' or exists (select 1 from public.attempts a where a.person_id = p.id)` across **all** tests in `attempts`. By contrast, `private.submission_counts` (line 50) includes a non-active student only if they have an attempt on *that specific test*.
- **Impact:** A student who was disabled or anonymised after attempting any past test stays in `v_members` permanently, inflating `r.batch.students` and distorting the `submitted / r.batch.students` ratio shown for every future test assigned to the batch.
- **Recommended fix:** Compute `batch.students` from active members (or per-test as active members plus non-active members with an attempt on *that* test), while keeping historical attempts in `v_members` only for tests where they participated.

---

### 3. [Privacy / Minimization — Low] `report_person` includes `email` in its JSON payload
- **Where:** `apps/exam/supabase/migrations/20261212060000_reports.sql` (`public.report_person`, line 234)
- **What happens:** `report_person` returns `'email', p.email` inside `person`. `PersonReportPage` (`apps/exam/src/app/t/people/[id]/page.tsx`) does not display `email`, and `find_students` (lines 384–392) intentionally excludes `email` from its returned fields.
- **Impact:** A teacher who does not share a batch with a student (e.g., `can_read_person` holds only because that student was assigned to or took a test the teacher owns/teaches) receives the student's email in the RPC response even though batch info is carefully redacted.
- **Recommended fix:** Remove `'email'` from `report_person`'s returned `person` object (or gate it on `private.is_admin() or private.shares_batch(p.id)`).

---

### 4. [Logic / UI — Low] Minor Phase 6 UI & edge-case gaps
1. **Stale indicator missing on Item Analysis (`apps/exam/src/app/t/tests/[id]/report/items/page.tsx`):** `TestReportPage` shows a `"these scores are out of date"` banner when `r.test.needs_reevaluation` is true (`report/page.tsx`, lines 63–68), whereas `ItemAnalysisPage` omits it even though `r.test.needs_reevaluation` is present in `ReportHeader`.
2. **Numeric keys not shown on Item Analysis (`apps/exam/src/app/t/tests/[id]/report/items/page.tsx`):** Owners/admins see `✓ key` on option-based questions, but `numeric` questions (`item.options.length === 0`) do not display `item.key.numeric_min` / `numeric_max`.
3. **1-character student search message (`apps/exam/src/app/t/results/page.tsx`, lines 52 & 94–96):** Searching `?student=a` calls `find_students('a')` (which requires `length >= 2`) and shows `"No student you can see matches “a”."` instead of prompting for at least 2 characters; also, switching phase tabs clears `student` from the URL.
4. **CSV formula regex defense-in-depth (`apps/exam/src/lib/reports/csv.ts`, line 10):** `FORMULA_START` checks `/^[=+\-@\t\r]/`. Today `people.full_name` and `roll_no` are `btrim`med on write, so leading spaces cannot occur; changing to `/^\s*[=+\-@\t\r]/` protects future exports if any untrimmed string column is added.
5. **Wall-clock time on reopened attempts (`20261212060000_reports.sql`, line 137):** `report_test` computes `time_ms` as `submitted_at - started_at`, which for a reopened attempt (`reopen_attempt`) spans from the original start through the reopen window.

---

## Status of Earlier Findings (Phases 0–5)

None of the findings from [CODE-REVIEW-PHASES-0-5.md](./CODE-REVIEW-PHASES-0-5.md) were modified in `152a52a..5a3cdc1` and they remain open going into Phase 7:

| # | Severity | Issue | Current Status (`5a3cdc1`) |
|---|---|---|---|
| 1 | High (Security) | Explanation images stored in `v.media` are returned by `student_get_paper`, signed by `ExamScreen`, and readable via `can_view_media` during an active attempt | **Open** |
| 2 | High (Logic) | Submissions/auto-submissions on a `teacher`-mode test after `evaluated_at` (after `closes_at` extension or `extra_attempts`) don't set `needs_reevaluation` | **Open** |
| 3 | High (Logic) | `keySchema` in `evaluate/actions.ts` uses `z.coerce.number()`, silently turning cleared numeric bounds (`""`) into `0` | **Open** |
| 4 | Medium (Logic) | `instant`-mode key/status edits leave stale scores visible and don't surface in `staff_dashboard` / `result_phase` | **Open** |
| 5 | Medium (Logic) | `AnswerQueue.put` overwrites un-flushed `time_ms` deltas; final question time isn't flushed on submit; `submit()` fails if a flush is `inFlight` | **Open** |
| 6 | Medium (UI) | Tamil option text `o.text_ta` in `review-list.tsx` is rendered raw instead of via `<RichText>` | **Open** |
| 7 | Medium-Low | `reopen_attempt` lacks `t.status = 'published'` guard; `extra_minutes` start-window asymmetry; `bonus` items still set `is_correct = false` on wrong answers | **Open** |
| 8 | Hardening | `apps/exam/tests/security/` (`SEC-01`–`SEC-14`), `T-INSTANT` `SEC-15` check, `SEC-16` save-oracle check, `SEC-18` `.next/static` grep, `admin_anonymise` UI button | **Open (Phase 7)** |
