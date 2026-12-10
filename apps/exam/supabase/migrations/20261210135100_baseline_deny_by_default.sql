-- Baseline: deny by default (PLAN §6; CLAUDE.md working rules).
--
-- Supabase normally lets the API roles (anon, authenticated) use every new table and function in
-- `public`. Here nothing is reachable until a later migration grants it explicitly, next to the
-- RLS policies that guard it. A forgotten grant fails closed (an error), never open (a leak).

-- 1. New tables, views and sequences in public: no privileges for the API roles.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;

-- 2. New functions: not executable by default. Postgres grants EXECUTE to PUBLIC globally, so revoke it
--    globally as well as Supabase's per-schema grant. RPCs grant execute to authenticated one by one.
alter default privileges for role postgres revoke execute on functions from public;
alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated;

-- 3. The private schema: answer keys, key overrides and helper functions live here (PLAN §6).
--    It is not in the API's exposed schemas, and the API roles cannot even look inside it.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
