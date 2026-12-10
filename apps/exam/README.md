# ACE Institutes Exams (`apps/exam`)

Online tests for ACE students, at `exam.acegroupofinstitute.in`. Next.js 16 + Supabase.

## Set up (once)

1. Node 22 (`nvm use`) and pnpm via corepack: `corepack enable pnpm`.
2. Docker: the local Supabase runs in it. This Mac uses **Colima** (installed in `~/.local/bin`, no admin rights):
   `colima start` once after each reboot (`colima stop` to free memory). Docker Desktop or OrbStack work too.
3. From the repo root: `pnpm install`.
4. In `apps/exam`: copy `.env.example` to `.env.local` and `supabase/.env.example` to `supabase/.env`.
5. `pnpm db:start`, then put the printed publishable key into `.env.local`.

## Everyday commands (in `apps/exam`)

| Command         | What it does                                             |
| --------------- | -------------------------------------------------------- |
| `pnpm dev`      | App on http://127.0.0.1:3000                             |
| `pnpm test`     | Unit and component tests (Vitest)                        |
| `pnpm test:db`  | Database tests (pgTAP; needs `pnpm db:start`)            |
| `pnpm test:e2e` | End-to-end tests against a production build (Playwright) |
| `pnpm db:reset` | Rebuild the local database from migrations and seed      |
| `pnpm db:types` | Regenerate `src/lib/database.types.ts` after a migration |

## Deploying

Vercel project `ace-exam`, root directory `apps/exam`. Preview deployments use the staging Supabase project; production uses prod.
`vercel.json` skips a build when neither this app nor a shared package changed.

## Runbook

Filled in during Phase 7 (PLAN §11): backups and restore, unpausing a free Supabase project, key correction during a live test,
and who to call.
