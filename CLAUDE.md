# ACE Group of Institutions: monorepo

ACE is an education institute in Puducherry, India (overseas education + exam coaching).
This is ACE's main repo. It holds the public website (`www.acegroupofinstitute.in`) and the internal exam platform
(`exam.acegroupofinstitute.in`) as two separate Next.js apps (DECISIONS D8, D15).
Business context, verticals and brand: `docs/PROJECT.md` (read it only when the task needs it).

## Current focus
**Exam platform** (`apps/exam`), built from `docs/exam-platform/PLAN.md` phase by phase.
Status of every workstream: `docs/ROADMAP.md`. Architecture decisions: `docs/DECISIONS.md`.

## Repo map
| Path | What | Status |
|---|---|---|
| `legacy/` | Old Next.js 15 website, still live on `www` from `main` | Frozen: read-only reference |
| `apps/exam/` | Exam platform (Next.js + Supabase, Vercel project `ace-exam`, serves `exam.`) | Active (created in Phase 0) |
| `apps/exam/supabase/` | Migrations, pgTAP tests, seed | Active |
| `apps/web/` | Redesigned website (Next.js, Vercel project `ace-web`, takes over `www` at cut-over) | Not started (blocked on design) |
| `packages/ui/` | Shared design tokens/components | Seeded in Phase 0; full design system pending |
| `docs/` | Plans, decisions, mockups | Keep current |

## Commands (run from repo root; pnpm via `corepack enable pnpm`)
- `pnpm i`: install all workspaces
- `pnpm --filter exam dev`: run the exam app
- `pnpm --filter exam test`: Vitest unit and component tests
- `pnpm --filter exam test:db`: pgTAP tests (`supabase test db`; needs `supabase start` and Docker)
- `pnpm --filter exam test:e2e`: Playwright
- `pnpm check`: lint + typecheck + unit tests (run before every commit)
- `pnpm check:full`: also pgTAP and E2E (needs Docker; CI always runs it)

## Working rules
- Never edit `legacy/` unless the task explicitly names it.
- The two apps never import from each other; shared code goes in `packages/`. No analytics or third-party scripts in `apps/exam`.
- Security lives in the database: every table has RLS on, deny by default. The UI hides; the DB enforces.
- Answer keys live in the `private` schema and never reach a student's browser before release.
- Every new table, RPC or policy ships with pgTAP tests for **every role** (see `docs/exam-platform/TEST-PLAN.md`).
- Schema changes only go in new migration files; never edit an applied migration.
- Store times as `timestamptz` (UTC) and display them in `Asia/Kolkata`.
- Keep UI text in English for v1; content (questions) may be Tamil or any Unicode.
- Small commits, one concern each, with Conventional Commit messages (`feat(exam): …`).
- When a decision is made or reversed, add one entry to `docs/DECISIONS.md`.
- When a phase finishes, tick it in `docs/ROADMAP.md` and note any deviations from the plan there.

## Token hygiene
- Read only the doc the task needs, and prefer the section over the whole file.
- Do not read `legacy/`, lockfiles, `public/` assets or `docs/**/mockup*.html` unless asked.
- App-specific conventions live in `apps/<app>/CLAUDE.md`, which loads only when working in that folder.
