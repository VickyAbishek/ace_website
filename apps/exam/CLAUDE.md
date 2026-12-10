# apps/exam: conventions

The exam platform at `exam.acegroupofinstitute.in`. Plan: `docs/exam-platform/PLAN.md`; tests: `docs/exam-platform/TEST-PLAN.md`.

@AGENTS.md

## Rules that are easy to miss

- Next.js 16: the request hook is `src/proxy.ts` (not `middleware.ts`). Read `node_modules/next/dist/docs/` before using an API you are unsure of.
- Cache Components is **off** and the root layout is `force-dynamic`: every page renders per request (CSP nonce, no shared caching of user data).
- Server code acts as the signed-in user via `src/lib/supabase/server.ts`. The secret key is never used.
- `src/proxy.ts` only sends signed-out people to `/login`. Access control lives in Postgres; check it again in every Server Action.
- New tables and functions are closed by default (migration `baseline_deny_by_default`). Each migration grants exactly what it needs,
  enables RLS, and ships pgTAP tests for every role in `supabase/tests/database/`.
- Supabase config is `supabase/config.jsonc` (CLI 3.x). The email provider is for local/CI only.
- No analytics or third-party scripts. Brand tokens and fonts come from `@ace/ui`.
- Use Tailwind utilities mapped to brand tokens (`bg-ink`, `text-brand-ink`, `font-serif`, `font-display`), not raw hex values.
