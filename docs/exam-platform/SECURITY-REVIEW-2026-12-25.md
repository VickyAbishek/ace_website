# Security Review: Exam Platform (whole `apps/exam`, as of `ad9a143`)

- **Scope:** `apps/exam/` only: all 20 migrations, the RPCs and RLS policies, `src/proxy.ts`, CSP and headers, the auth callback,
  the CSV export route, the attempt client (answer queue) and the result review UI. The website (`legacy/`, `apps/web/`) is out of scope.
- **Inputs:** a fresh pass over the code, plus verification of the two earlier reviews by another model:
  [CODE-REVIEW-PHASES-0-5.md](./CODE-REVIEW-PHASES-0-5.md) and [CODE-REVIEW-PHASE-6.md](./CODE-REVIEW-PHASE-6.md).
- **Method:** static reading of the code against PLAN §6 and TEST-PLAN §5. No tests were run for this review; each fix must add a
  failing pgTAP or unit test first.

## Verdict

The design holds: no student-facing path reads `private.question_keys` before release, no table grants students direct SELECT
on attempts, tests or questions, every `SECURITY DEFINER` function pins `search_path = ''`, the app never uses the secret key,
redirects after sign-in are same-origin only, and the CSP is per request with a nonce. The problems found are about **when** data
becomes visible and **flags that are not set**, not missing access checks.

## 1. Earlier findings, verified

| # | Finding (earlier review) | Verdict | Evidence |
|---|---|---|---|
| A1 | Explanation images reach students during a live attempt | **Confirmed · High** | `student_get_paper` returns `v.media`, which holds every image of the version, explanation included; `can_view_media` lets an `in_progress` student sign any of them (`20261211110000_evaluation_core.sql:103`). An explanation image can give the answer away. |
| A2 | Late submissions after evaluation do not set `needs_reevaluation` | **Confirmed · High** | Only `reopen_attempt` and `mark_stale` set the flag. Reachable path: after evaluation, `set_person_override` (later close, extra minutes or extra attempts) lets a student start and submit; `student_submit`, `my_attempt` and `finalize_expired` never flag the test, so the paper stays ungraded and the release guard does not notice. |
| A3 | Clearing a numeric key bound saves `0` | **Confirmed · High (data integrity)** | `evaluate/actions.ts:64` uses `z.coerce.number()`, and `Number('') === 0`. |
| A4 | Instant-mode key or status edits leave stale scores visible | **Confirmed · Medium** | `mark_stale` sets the flag, but `scores_visible` ignores it for instant tests, so students keep the old score until someone re-runs evaluation. |
| A5 | Offline queue overwrites unsent `time_ms` | **Confirmed · Medium** | `queue.ts` `put()` replaces the entry for an item; the server adds `time_ms` to the total, so time from the replaced, unsent save is lost. |
| A6 | Tamil option text in result review is not `RichText` | **Confirmed · Low** (rendering, not security) | `review-list.tsx:77-80` prints `o.text_ta` in a plain span: maths and images in Tamil options don't render. React escapes it, so there is no XSS. |
| A7 | `reopen_attempt` works on archived tests | **Confirmed · Medium-Low** | `lock_editable_test` checks ownership only, never `status`. |
| P1 | Archived-before-opening exams listed as `missed` | **Confirmed · Medium** | `report_person` missed branch has no `t.status = 'published'` check. |
| P2 | `report_batch` student count counts former students from any test | **Confirmed · Medium** | `exists (… attempts a where a.person_id = p.id)` is not limited to this batch's tests. |
| P3 | `report_person` returns `email` | **Confirmed · Low** | Teachers already read batchmates' emails through `people` RLS, but this RPC also reaches students who are only linked through a test assignment. Drop the field unless a screen needs it. |
| P4 | Minor report UI gaps | Not re-checked line by line | Cosmetic; fix with P1/P2. |

One thing I suspected but ruled out: instant-mode attempts closed lazily *are* graded, because `my_attempt` was redefined in
`evaluation_core.sql:215` to call `evaluate_attempts`.

## 2. New findings

### N1 · High (launch configuration) · Email sign-up must not reach the hosted project as configured locally
`supabase/config.jsonc` enables email sign-up with `enable_confirmations: false`, so local users are auto-confirmed. `link_person`
trusts `email_confirmed_at`, so if the hosted project had the same settings, anyone could sign up with a pre-registered student's
or teacher's email and be linked to that person, role included.
**Fix:** in staging and production, turn the email provider off (Google only), or at least require confirmation. Add a launch-checklist
line, plus a CI or startup check that reads the auth settings.

### N2 · Medium · Reopening an attempt after solutions were visible
`reopen_attempt` does not check whether that student could already see keys and explanations (`solutions_visible`). A teacher can
reopen a student who has read the answers. Moving the deadline correctly hides solutions from everyone again, but by then the
reopened student may have seen them. **Fix:** refuse with `SOLUTIONS_SEEN` when `private.solutions_visible(a, t)` was true for the
attempt, or require an explicit `force` flag that is written to the audit log.

### N3 · Low · `media` is supplied by the client, not derived from the text
`save_question` / `import_questions` accept a `media` array from the payload, checked only for name shape. A teacher can attach any
existing object name, and students in a test with that question can then view it. Staff can already see all media, so the gain is
small. **Fix with A1:** compute media on the server from `stem` + options, store the explanation's images apart
(`explanation_media`), and sign the second list only in `attempt_review`.

## 3. Checked and fine
- RLS on every table; students have no direct SELECT on tests, items, questions, attempts or answers; writes go only through RPCs.
- `private.me()` and `my_role()` require `status = 'active'`, so disabled people fail on their next call.
- Saving answers: item must be in the attempt's `item_order`, at most 50 per call and 64 KB, time is clamped, answer shape is checked
  by `answer_problem`, and the session nonce is enforced.
- `student_get_paper` and `student_get_result` never read keys before `solutions_visible`; `attempt_review` is revoked from clients.
- Storage bucket is private, 1 MB, images only, upload names are random UUIDs; signed URLs are short-lived.
- Auth callback: `safeNextPath` blocks `//`, backslashes and control characters. Responses are `no-store`.
- Headers: HSTS, `X-Frame-Options: DENY`, `nosniff`, Permissions-Policy, CSP nonce plus `strict-dynamic`; no secret key in `src/`.

## 4. Fix order
1. A1 + N3 (one migration: split explanation media, derive media on the server)
2. A2 (flag the test whenever an attempt closes after `evaluated_at`) and A4 (instant: re-grade on key or status change, or hide scores while stale)
3. A3, then A7 + N2 together in `reopen_attempt`
4. P1, P2, P3, A5, A6
5. N1 goes on the Phase 7 launch checklist (blocked on hosted Supabase)

## 5. Fix status (2026-12-25, all verified locally: pgTAP 671, unit 238, E2E 98 green)

| # | Status | Commit subject |
|---|---|---|
| A1 + N3 | Fixed | `fix(exam): students get only stem and option images while writing` (migration `20261225100000_paper_media`, pgTAP 013) |
| A2 | Fixed | `feat(exam): results grade and publish automatically at a set time` (trigger `attempts_flag_late_close`, pgTAP 012) |
| A3 | Fixed | `fix(exam): refuse a blank numeric key bound instead of saving 0` (`src/lib/evaluation/key.ts`, unit test) |
| A4 | Fixed | `fix(exam): no stale scores after a key fix or drop` (pgTAP 014) |
| A5 | Fixed | `fix(exam): keep every second of question time through the offline queue` (queue unit tests) |
| A6 | Fixed | `fix(exam): render Tamil answer options with RichText in the result review` (component test) |
| A7 + N2 | Fixed | `fix(exam): refuse reopening on archived tests or after solutions were seen` (pgTAP 015). Extra minutes extend writing time, not the start window: by design, no change |
| P1-P3 | Fixed | `fix(exam): report fixes for cancelled exams, batch counts and email` (pgTAP 016) |
| N1 | Fixed in the database; launch item stays | `fix(exam): only Google sign-ins claim people outside local and CI` (pgTAP 017). PLAN §11 still turns the email provider off |
| P4 | Not changed | Cosmetic, not re-verified |
| A7.3 | Not changed | Bonus items still count wrong guesses against accuracy (statistics only, not security) |
