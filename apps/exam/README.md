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
