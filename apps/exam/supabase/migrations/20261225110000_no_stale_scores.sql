-- SECURITY-REVIEW A4: a key fix or drop never leaves stale scores in front of students.
-- Instant tests (scores show on submit) re-grade at once instead of being flagged. Released teacher-mode tests are
-- re-graded by the job whether or not they have a scheduled time (manual releases included).

create or replace function private.mark_stale(p_test_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if (select evaluation_mode from public.tests where id = p_test_id) = 'instant' then
    perform private.evaluate_attempts(p_test_id, null);
    update public.tests set needs_reevaluation = false where id = p_test_id and needs_reevaluation;
    return false;
  end if;
  update public.tests set needs_reevaluation = true
   where id = p_test_id and exists (select 1 from public.attempts a where a.test_id = p_test_id and a.graded_at is not null);
  return found;
end $$;

-- Same as Phase 6b, also picking released tests that need a re-run.
create or replace function private.auto_release_due() returns int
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
       and ((x.results_release_at is not null and x.results_release_at <= now()
             and (x.evaluated_at is null or x.needs_reevaluation or x.results_released_at is null))
            or (x.results_released_at is not null and x.needs_reevaluation))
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

revoke all on function private.mark_stale(uuid), private.auto_release_due() from public, anon, authenticated;
