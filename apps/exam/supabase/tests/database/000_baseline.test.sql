-- Baseline security guards (TEST-PLAN §3, PLAN §11 launch checklist). Runs with `pnpm test:db`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

-- The private schema exists and anon cannot use it.
select has_schema('private');
select ok(not has_schema_privilege('anon', 'private', 'USAGE'), 'anon cannot use the private schema');
-- authenticated has USAGE only so RLS policies can call the private.* helpers (PLAN §6.5); it gets no table there.
select is_empty(
  $$ select table_name::text from information_schema.role_table_grants
      where grantee in ('anon', 'authenticated') and table_schema = 'private' $$,
  'the API roles have no privileges on any table in private'
);

-- Every table in public has row-level security on. Stays true as tables are added.
select is_empty(
  $$ select c.relname::text
       from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity $$,
  'every table in public has RLS enabled'
);

-- A table created later gets no privileges for the API roles unless a migration grants them.
create table public.__probe (id int);
select ok(not has_table_privilege('anon', 'public.__probe', 'SELECT'), 'a new table is not readable by anon');
select ok(not has_table_privilege('authenticated', 'public.__probe', 'SELECT'), 'a new table is not readable by authenticated');
select ok(not has_table_privilege('authenticated', 'public.__probe', 'INSERT'), 'a new table is not writable by authenticated');

-- A function created later is not callable by the API roles unless a migration grants it.
create function public.__probe_fn() returns int language sql as 'select 1';
select ok(not has_function_privilege('anon', 'public.__probe_fn()', 'EXECUTE'), 'a new function is not callable by anon');
select ok(not has_function_privilege('authenticated', 'public.__probe_fn()', 'EXECUTE'), 'a new function is not callable by authenticated');

-- anon has no table grants at all in public (launch checklist).
select is_empty(
  $$ select table_name::text from information_schema.role_table_grants
      where grantee = 'anon' and table_schema = 'public' $$,
  'anon has no table grants in public'
);

select * from finish();
rollback;
