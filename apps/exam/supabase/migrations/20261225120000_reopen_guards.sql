-- SECURITY-REVIEW A7 + N2: reopening needs a published test, and is refused once the student could see the
-- solutions. (Extra minutes adding writing time, not start time, is by design: see the review.)

-- Same as Phase 5, with the two guards.
create or replace function public.reopen_attempt(p_attempt_id uuid, p_extra_minutes int, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  a public.attempts;
  t public.tests;
  v_reason text := nullif(btrim(p_reason), '');
begin
  select * into a from public.attempts where id = p_attempt_id;
  if not found then perform private.fail('NOT_FOUND'); end if;
  t := private.lock_editable_test(a.test_id, v_me);
  select * into a from public.attempts where id = p_attempt_id for update;
  if p_extra_minutes is null or p_extra_minutes not between 1 and 600 then perform private.fail('INVALID_MINUTES'); end if;
  if v_reason is null or length(v_reason) > 300 then perform private.fail('REASON_REQUIRED'); end if;
  if a.status = 'in_progress' then perform private.fail('INVALID_STATE', 'in_progress'); end if;
  if t.status <> 'published' then perform private.fail('INVALID_STATE', t.status::text); end if;
  -- A student who has seen the keys and explanations must not write again (they would know the answers).
  if private.solutions_visible(a, t) then perform private.fail('SOLUTIONS_SEEN'); end if;
  if exists (select 1 from public.attempts x where x.test_id = a.test_id and x.person_id = a.person_id
               and x.status = 'in_progress') then
    perform private.fail('ATTEMPT_IN_PROGRESS');
  end if;

  update public.attempts
     set status = 'in_progress', submitted_at = null, deadline_at = now() + make_interval(mins => p_extra_minutes),
         session_nonce = gen_random_uuid(), score = null, max_score = null, n_correct = null, n_wrong = null,
         n_unanswered = null, graded_at = null
   where id = a.id returning * into a;
  update public.attempt_answers set is_correct = null, marks_awarded = null where attempt_id = a.id;
  if t.evaluated_at is not null then update public.tests set needs_reevaluation = true where id = t.id; end if;
  perform private.audit(v_me, 'ATTEMPT_REOPENED', 'attempts', a.id, jsonb_build_object(
    'test_id', t.id, 'person_id', a.person_id, 'extra_minutes', p_extra_minutes, 'reason', v_reason,
    'deadline_at', a.deadline_at));
  return jsonb_build_object('attempt_id', a.id, 'deadline_at', a.deadline_at, 'server_now', now());
end $$;
