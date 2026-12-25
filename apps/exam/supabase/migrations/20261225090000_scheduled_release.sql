-- Phase 6b: results publish themselves at a set time (DECISIONS D21). No manual Evaluate/Release step.
-- An exam test carries results_release_at. When it passes and nobody can still be writing (the latest close,
-- per-person overrides included), pg_cron grades every attempt and releases. A paper that closes after the test
-- was graded flags it, so the same job re-grades it (also fixes SECURITY-REVIEW A2). A key fix or drop does the same.
-- null = held: the teacher publishes by hand (unrelease sets it to null).

alter table public.tests add column results_release_at timestamptz;

-- ---------------------------------------------------------------- the publication time stays consistent
-- Practice and instant tests have no publication time (each result shows on submit). Publishing an exam with no time
-- set defaults it to the close + 30 minutes. Moving the close later moves an unchanged publication time by the same
-- amount, so the gap the teacher chose is kept. Results never publish before the close.
create function private.tests_release_time() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.mode = 'practice' or new.evaluation_mode = 'instant' then
    new.results_release_at := null;
    return new;
  end if;
  if tg_op = 'UPDATE' and old.closes_at is not null and new.closes_at > old.closes_at
     and new.results_release_at is not null and new.results_release_at is not distinct from old.results_release_at then
    new.results_release_at := new.results_release_at + (new.closes_at - old.closes_at);
  end if;
  if new.status = 'published' and (tg_op = 'INSERT' or old.status = 'draft')
     and new.results_release_at is null and new.closes_at is not null then
    new.results_release_at := new.closes_at + interval '30 minutes';
  end if;
  if new.results_release_at is not null and new.closes_at is not null and new.results_release_at < new.closes_at then
    raise exception using errcode = 'P0001', message = 'RELEASE_BEFORE_CLOSE', detail = '';
  end if;
  return new;
end $$;

create trigger tests_release_time before insert or update on public.tests
  for each row execute function private.tests_release_time();

-- ---------------------------------------------------------------- a paper closing after grading flags the test
create function private.attempts_flag_late_close() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'in_progress' and new.status <> 'in_progress' then
    update public.tests set needs_reevaluation = true
     where id = new.test_id and evaluation_mode = 'teacher' and evaluated_at is not null and not needs_reevaluation;
  end if;
  return new;
end $$;

create trigger attempts_flag_late_close after update of status on public.attempts
  for each row execute function private.attempts_flag_late_close();

-- ---------------------------------------------------------------- the builder accepts the time
-- The original body is kept as apply_test_details_core; the new wrapper adds one key.
alter function private.apply_test_details(uuid, jsonb) rename to apply_test_details_core;

create function private.apply_test_details(p_test_id uuid, p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.apply_test_details_core(p_test_id, p - 'results_release_at');
  if p ? 'results_release_at' then
    begin
      update public.tests set results_release_at = nullif(p ->> 'results_release_at', '')::timestamptz where id = p_test_id;
    exception when invalid_datetime_format or datetime_field_overflow then perform private.fail('INVALID_TIME');
    end;
  end if;
end $$;

-- Same as Phase 3, with results_release_at among the keys a published test may change.
create or replace function public.update_published_test(p_test_id uuid, p_patch jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  t public.tests := private.lock_editable_test(p_test_id, v_me);
  v_bad text;
  v_close timestamptz;
  v_added int := 0;
begin
  if t.status <> 'published' then perform private.fail('INVALID_STATE', t.status::text); end if;
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' then perform private.fail('INVALID_INPUT'); end if;
  select string_agg(k, ',') into v_bad from jsonb_object_keys(p_patch) k
   where k not in ('title', 'description', 'instructions', 'closes_at', 'evaluation_mode', 'solutions_visible',
                   'results_release_at', 'add_batch_ids', 'add_person_ids');
  if v_bad is not null then perform private.fail('TEST_LOCKED', v_bad); end if;

  if p_patch ? 'closes_at' then
    begin
      v_close := nullif(p_patch ->> 'closes_at', '')::timestamptz;
    exception when invalid_datetime_format or datetime_field_overflow then perform private.fail('INVALID_TIME');
    end;
    if v_close is null and t.mode = 'exam' then perform private.fail('WINDOW_INVALID'); end if;
    if v_close is not null and (v_close <= now() or v_close <= t.opens_at) then perform private.fail('WINDOW_INVALID'); end if;
    if v_close is not null and t.closes_at is not null and v_close < t.closes_at and t.opens_at <= now() then
      perform private.fail('WINDOW_SHORTEN_LOCKED');
    end if;
  end if;
  if p_patch ? 'evaluation_mode' and (p_patch ->> 'evaluation_mode') is distinct from t.evaluation_mode::text
     and (t.mode = 'practice' or private.test_has_attempts(t.id)) then
    perform private.fail('EVALUATION_MODE_LOCKED');
  end if;

  perform private.apply_test_details(t.id, p_patch - 'add_batch_ids' - 'add_person_ids');
  if p_patch ? 'add_batch_ids' or p_patch ? 'add_person_ids' then
    v_added := private.add_assignments(t.id, p_patch -> 'add_batch_ids', p_patch -> 'add_person_ids', v_me);
  end if;
  perform private.audit(v_me, 'TEST_UPDATED', 'tests', t.id,
    (p_patch - 'title' - 'description' - 'instructions') || jsonb_build_object('previous_closes_at', t.closes_at));
  return jsonb_build_object('test_id', t.id, 'assignments_added', v_added, 'server_now', now());
end $$;

-- Holding results back also stops automatic publication; the teacher publishes by hand or sets a new time.
create or replace function public.unrelease_results(p_test_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  t public.tests := private.lock_editable_test(p_test_id, v_me);
begin
  update public.tests set results_released_at = null, results_release_at = null where id = t.id;
  if t.results_released_at is not null or t.results_release_at is not null then
    perform private.audit(v_me, 'RESULTS_UNRELEASED', 'tests', t.id,
      jsonb_build_object('was', t.results_released_at, 'scheduled', t.results_release_at));
  end if;
  return jsonb_build_object('test_id', t.id, 'results_released_at', null, 'server_now', now());
end $$;

-- ---------------------------------------------------------------- the job
-- Every due exam test that is closed for everyone: grade all attempts, mark it evaluated and released. Re-runs
-- itself for a test flagged after release (late paper, key fix, drop). Returns how many tests it published.
create function private.auto_release_due() returns int
language plpgsql security definer set search_path = '' as $$
declare
  t public.tests;
  v_res jsonb;
  n int := 0;
begin
  perform private.finalize_expired();
  for t in
    select * from public.tests x
     where x.status = 'published' and x.mode = 'exam' and x.evaluation_mode = 'teacher'
       and x.results_release_at is not null and x.results_release_at <= now()
       and (x.evaluated_at is null or x.needs_reevaluation or x.results_released_at is null)
     order by x.results_release_at
       for update skip locked
  loop
    continue when private.evaluation_blocker(t) is not null;
    v_res := private.evaluate_attempts(t.id, null);
    update public.tests
       set evaluated_at = now(), evaluation_runs = evaluation_runs + 1, needs_reevaluation = false,
           results_released_at = coalesce(results_released_at, now())
     where id = t.id returning * into t;
    perform private.audit(null, 'RESULTS_AUTO_RELEASED', 'tests', t.id, jsonb_build_object(
      'run', t.evaluation_runs, 'graded', v_res -> 'graded', 'changed_count', jsonb_array_length(v_res -> 'changed')));
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function private.tests_release_time(), private.attempts_flag_late_close(), private.auto_release_due(),
  private.apply_test_details(uuid, jsonb), private.apply_test_details_core(uuid, jsonb) from public, anon, authenticated;

select cron.schedule('auto-release-results', '* * * * *', 'select private.auto_release_due()');
