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
- [ ] Phase 2: Question bank (CRUD, versions, taxonomy, maths, images, CSV/XLSX import)
- [ ] Phase 3: Test builder, scheduling, assignment, student preview, publish lock
- [ ] Phase 4: Test taking (start/resume, timer, autosave, offline queue, submit, auto-submit)
- [ ] Phase 5: Evaluation (teacher-triggered by default, instant optional), key correction and re-evaluation, release, student results, answer-leak tests
- [ ] Phase 6: Statistics and reports, CSV export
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
- 2026-12-10 · Phases 0–3 · Owner's call: build several phases locally first; set up Vercel, hosted Supabase (staging/prod) and Google OAuth later, before the first staging test. · Faster iteration; infra is configured once the app is worth deploying. Phase acceptance meanwhile = local + CI green.
