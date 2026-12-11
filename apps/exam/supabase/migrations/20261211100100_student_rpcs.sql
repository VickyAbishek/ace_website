-- Phase 4: the student RPCs (PLAN §7, §6.7-6.8, §6.14; TEST-PLAN ATT, SEC-05/06/16/19).
--
-- Rules every function here follows:
--   * identity comes from auth.uid() only; an attempt that is not the caller's is NOT_FOUND, never FORBIDDEN;
--   * the server clock decides everything; saves are accepted until deadline_at + 30 s;
--   * nothing reads private.question_keys: saving and submitting are correctness-blind, so a response can
--     never reveal whether an answer was right (SEC-16);
--   * an expired attempt is closed lazily by whichever call notices it, and that close is committed, so these
--     calls report "closed" in their result instead of raising (a raise would roll the close back).

-- ---------------------------------------------------------------- helpers

-- The active caller's id if they are a student, else NOT_ACTIVE / FORBIDDEN.
create function private.require_student() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_id uuid := private.require_active();
begin
  if private.my_role() <> 'student' then perform private.fail('FORBIDDEN'); end if;
  return v_id;
end $$;

-- The student's effective deadline for an attempt starting now (ATT-04): start + duration + extra minutes,
-- but never past their close (plus the same extra minutes). Null when the test is untimed and open-ended.
create function private.attempt_deadline(p_test public.tests, p_close timestamptz, p_extra int) returns timestamptz
language sql stable set search_path = '' as $$
  select case
    when p_test.duration_minutes is null and p_close is null then null
    when p_test.duration_minutes is null then p_close + make_interval(mins => p_extra)
    when p_close is null then now() + make_interval(mins => p_test.duration_minutes + p_extra)
    else least(now() + make_interval(mins => p_test.duration_minutes + p_extra), p_close + make_interval(mins => p_extra))
  end;
$$;

-- Lock the caller's attempt, closing it first if its time is up. NOT_FOUND unless it is theirs.
create function private.my_attempt(p_attempt_id uuid) returns public.attempts
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_student();
  a public.attempts;
begin
  select * into a from public.attempts where id = p_attempt_id and person_id = v_me for update;
  if not found then perform private.fail('NOT_FOUND'); end if;
  if a.status = 'in_progress' and a.deadline_at is not null and a.deadline_at + private.save_grace() < now() then
    update public.attempts set status = 'auto_submitted', submitted_at = now() where id = a.id returning * into a;
  end if;
  return a;
end $$;

-- An attempt that is still live and owned by this session. SESSION_REPLACED for an old tab or device.
create function private.require_session(a public.attempts, p_nonce uuid) returns void
language plpgsql stable set search_path = '' as $$
begin
  if a.status = 'in_progress' and a.session_nonce is distinct from p_nonce then
    perform private.fail('SESSION_REPLACED');
  end if;
end $$;

-- Where a student stands on one test: the state the dashboard and instructions page show.
create function private.student_test_state(p_test public.tests, p_me uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  w record;
  v_used int;
  v_live public.attempts;
  v_last public.attempts;
  v_cutoff timestamptz;
  v_state text;
begin
  select * into w from private.effective_window(p_test.id, p_me);
  select count(*) into v_used from public.attempts where test_id = p_test.id and person_id = p_me;
  select * into v_live from public.attempts
   where test_id = p_test.id and person_id = p_me and status = 'in_progress'
     and (deadline_at is null or deadline_at + private.save_grace() >= now());
  select * into v_last from public.attempts
   where test_id = p_test.id and person_id = p_me and status <> 'in_progress'
   order by attempt_no desc limit 1;
  v_cutoff := case when p_test.late_entry_minutes is null or w.opens_at is null then null
                   else w.opens_at + make_interval(mins => p_test.late_entry_minutes) end;

  v_state := case
    when v_live.id is not null then 'in_progress'
    when w.opens_at is not null and now() < w.opens_at then 'upcoming'
    when (w.closes_at is null or now() < w.closes_at) and (v_cutoff is null or now() <= v_cutoff)
         and (w.max_attempts is null or v_used < w.max_attempts) then 'open'
    when v_used > 0 then 'submitted'
    else 'missed' end;

  return jsonb_build_object(
    'state', v_state,
    'opens_at', w.opens_at, 'closes_at', w.closes_at, 'late_entry_until', v_cutoff,
    'extra_minutes', w.extra_minutes,
    'attempts_used', v_used, 'attempts_allowed', w.max_attempts,
    'live_attempt_id', v_live.id, 'live_deadline_at', v_live.deadline_at,
    'live_answered', case when v_live.id is null then null else
      (select count(*) from public.attempt_answers aa where aa.attempt_id = v_live.id
        and (aa.not_known or coalesce(cardinality(aa.selected_option_ids), 0) > 0 or aa.numeric_value is not null)) end,
    'last_attempt_id', v_last.id, 'last_submitted_at', v_last.submitted_at, 'last_status', v_last.status);
end $$;

-- Totals a student may know before starting: counts and marks, nothing about content.
create function private.test_paper_totals(p_test_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'questions', count(*),
    'sections', count(distinct i.section_id),
    'total_marks', coalesce(sum(coalesce(i.marks, t.default_marks)), 0))
    from public.test_items i join public.tests t on t.id = i.test_id
   where i.test_id = p_test_id and i.status <> 'dropped';
$$;

-- ---------------------------------------------------------------- dashboard and instructions

-- Published tests assigned to the caller, with their state (PLAN §8.8). Scores arrive in Phase 5.
create function public.student_dashboard() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := private.require_student();
begin
  return jsonb_build_object(
    'tests', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', t.id, 'title', t.title, 'mode', t.mode, 'category', c.name,
               'duration_minutes', t.duration_minutes, 'answer_not_known_option', t.answer_not_known_option,
               'blank_penalty', t.blank_penalty) || private.test_paper_totals(t.id) || private.student_test_state(t, v_me)
             order by coalesce(o.opens_at, t.opens_at) nulls first, t.title)
        from public.tests t
        left join public.exam_categories c on c.id = t.category_id
        left join public.test_person_overrides o on o.test_id = t.id and o.person_id = v_me
       where t.status = 'published' and private.is_assigned(t.id, v_me)), '[]'::jsonb),
    'server_now', now());
end $$;

-- The instructions page: rules, marking and the student's state. NOT_FOUND unless it is assigned to them.
create function public.student_test_overview(p_test_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := private.require_student();
  t public.tests;
begin
  select * into t from public.tests where id = p_test_id and status = 'published';
  if not found or not private.is_assigned(t.id, v_me) then perform private.fail('NOT_FOUND'); end if;
  return jsonb_build_object(
    'id', t.id, 'title', t.title, 'instructions', t.instructions, 'mode', t.mode,
    'category', (select name from public.exam_categories where id = t.category_id),
    'duration_minutes', t.duration_minutes, 'default_marks', t.default_marks, 'default_negative', t.default_negative,
    'answer_not_known_option', t.answer_not_known_option, 'blank_penalty', t.blank_penalty,
    'evaluation_mode', t.evaluation_mode)
    || private.test_paper_totals(t.id) || private.student_test_state(t, v_me)
    || jsonb_build_object('server_now', now());
end $$;

-- ---------------------------------------------------------------- start, resume, paper

-- Start a new attempt or resume the live one, rotating the session nonce (ATT-01..04, PLAN §6.7).
create function public.student_start_or_resume(p_test_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_student();
  t public.tests;
  w record;
  a public.attempts;
  v_used int;
  v_order uuid[];
  v_options jsonb;
begin
  select * into t from public.tests where id = p_test_id for share;
  if not found or t.status <> 'published' then perform private.fail('NOT_AVAILABLE'); end if;

  -- Resume first: a student removed from the batch mid-attempt may still finish (ATT-12).
  select * into a from public.attempts where test_id = t.id and person_id = v_me and status = 'in_progress' for update;
  if found then
    select * into a from private.my_attempt(a.id);
    if a.status = 'in_progress' then
      update public.attempts set session_nonce = gen_random_uuid() where id = a.id returning * into a;
      insert into public.attempt_events (attempt_id, kind) values (a.id, 'session_replaced');
      return jsonb_build_object('attempt_id', a.id, 'nonce', a.session_nonce, 'resumed', true,
                                'deadline_at', a.deadline_at, 'server_now', now());
    end if;
  end if;

  if not private.is_assigned(t.id, v_me) then perform private.fail('NOT_ASSIGNED'); end if;
  select * into w from private.effective_window(t.id, v_me);
  if w.opens_at is not null and now() < w.opens_at then perform private.fail('NOT_OPEN'); end if;
  if w.closes_at is not null and now() >= w.closes_at then perform private.fail('CLOSED'); end if;
  if t.late_entry_minutes is not null and w.opens_at is not null
     and now() > w.opens_at + make_interval(mins => t.late_entry_minutes) then
    perform private.fail('LATE_ENTRY_CLOSED');
  end if;
  select count(*) into v_used from public.attempts where test_id = t.id and person_id = v_me;
  if w.max_attempts is not null and v_used >= w.max_attempts then perform private.fail('NO_ATTEMPTS_LEFT'); end if;

  -- Sections keep their order; items inside a section are shuffled when the test says so.
  select array_agg(i.id order by s.position, case when t.shuffle_questions then random() else i.position end)
    into v_order
    from public.test_items i join public.test_sections s on s.id = i.section_id
   where i.test_id = t.id and i.status <> 'dropped';
  if v_order is null then perform private.fail('NOT_AVAILABLE'); end if;

  -- Options are shuffled unless the test or the question fixes their order. "Answer not known" is not an
  -- option row at all, so it always shows last.
  select coalesce(jsonb_object_agg(i.id, (
           select jsonb_agg(o ->> 'id' order by case when t.shuffle_options and not v.fixed_option_order then random() else ord end)
             from jsonb_array_elements(v.options) with ordinality x(o, ord))), '{}'::jsonb)
    into v_options
    from public.test_items i join public.question_versions v on v.id = i.question_version_id
   where i.test_id = t.id and jsonb_array_length(v.options) > 0;

  insert into public.attempts (test_id, person_id, attempt_no, deadline_at, item_order, option_order)
  values (t.id, v_me, v_used + 1, private.attempt_deadline(t, w.closes_at, w.extra_minutes), v_order, v_options)
  returning * into a;

  return jsonb_build_object('attempt_id', a.id, 'nonce', a.session_nonce, 'resumed', false,
                            'deadline_at', a.deadline_at, 'server_now', now());
end $$;

-- Resume by attempt id (a refresh or a second device). Never creates an attempt.
create function public.student_resume_attempt(p_attempt_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a public.attempts;
begin
  select * into a from private.my_attempt(p_attempt_id);
  if a.status <> 'in_progress' then
    return jsonb_build_object('attempt_id', a.id, 'status', a.status, 'server_now', now());
  end if;
  update public.attempts set session_nonce = gen_random_uuid() where id = a.id returning * into a;
  insert into public.attempt_events (attempt_id, kind) values (a.id, 'session_replaced');
  return jsonb_build_object('attempt_id', a.id, 'status', a.status, 'nonce', a.session_nonce,
                            'deadline_at', a.deadline_at, 'server_now', now());
end $$;

-- The paper for a live attempt, in this student's order, with their saved answers. Never keys,
-- explanations, topics, difficulty or scores (ATT-05, SEC-19). A closed attempt returns no items.
create function public.student_get_paper(p_attempt_id uuid, p_nonce uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  a public.attempts;
  t public.tests;
begin
  select * into a from private.my_attempt(p_attempt_id);
  perform private.require_session(a, p_nonce);
  select * into t from public.tests where id = a.test_id;
  if a.status <> 'in_progress' then
    return jsonb_build_object('attempt', jsonb_build_object('id', a.id, 'status', a.status), 'server_now', now());
  end if;

  return jsonb_build_object(
    'test', jsonb_build_object('id', t.id, 'title', t.title, 'mode', t.mode,
              'answer_not_known_option', t.answer_not_known_option, 'blank_penalty', t.blank_penalty),
    'attempt', jsonb_build_object('id', a.id, 'status', a.status, 'started_at', a.started_at, 'deadline_at', a.deadline_at),
    'sections', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title, 'instructions', s.instructions)
                                           order by s.position)
                            from public.test_sections s
                           where s.test_id = t.id and exists (select 1 from public.test_items i where i.section_id = s.id and i.id = any (a.item_order))),
                         '[]'::jsonb),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', i.id, 'section_id', i.section_id, 'type', q.type, 'stem', v.stem, 'stem_ta', v.stem_ta,
               'options', coalesce((
                  select jsonb_agg(jsonb_build_object('id', o ->> 'id', 'text', o ->> 'text', 'text_ta', o ->> 'text_ta') order by k.ord)
                    from jsonb_array_elements_text(a.option_order -> i.id::text) with ordinality k(oid, ord)
                    join jsonb_array_elements(v.options) o on o ->> 'id' = k.oid), '[]'::jsonb),
               'media', to_jsonb(v.media),
               'marks', coalesce(i.marks, t.default_marks), 'negative_marks', coalesce(i.negative_marks, t.default_negative))
             order by n.ord)
        from unnest(a.item_order) with ordinality n(item_id, ord)
        join public.test_items i on i.id = n.item_id
        join public.questions q on q.id = i.question_id
        join public.question_versions v on v.id = i.question_version_id), '[]'::jsonb),
    'saved', coalesce((
      select jsonb_agg(jsonb_build_object('item_id', aa.test_item_id, 'selected', to_jsonb(aa.selected_option_ids),
               'numeric', aa.numeric_value::text, 'not_known', aa.not_known, 'marked', aa.marked_for_review))
        from public.attempt_answers aa where aa.attempt_id = a.id), '[]'::jsonb),
    'server_now', now());
end $$;

-- ---------------------------------------------------------------- saving

-- Why one answer cannot be stored, or null when it is fine. Format only: never the key (SEC-16).
create function private.answer_problem(
  p_type public.question_type, p_options jsonb, p_not_known_allowed boolean,
  p_selected jsonb, p_numeric jsonb, p_not_known boolean) returns text
language plpgsql immutable set search_path = '' as $$
declare
  v_ids text[];
  v_n int;
begin
  if p_selected is not null and jsonb_typeof(p_selected) not in ('array', 'null') then return 'INVALID_SELECTION'; end if;
  if p_selected is not null and jsonb_typeof(p_selected) = 'array' then
    if exists (select 1 from jsonb_array_elements(p_selected) e where jsonb_typeof(e) <> 'string') then return 'INVALID_SELECTION'; end if;
    select array_agg(distinct e) into v_ids from jsonb_array_elements_text(p_selected) e;
  end if;
  v_n := coalesce(cardinality(v_ids), 0);

  if p_not_known then
    if not p_not_known_allowed or p_type <> 'single' then return 'NOT_KNOWN_NOT_ALLOWED'; end if;
    if v_n > 0 or (p_numeric is not null and jsonb_typeof(p_numeric) <> 'null') then return 'NOT_KNOWN_WITH_ANSWER'; end if;
    return null;
  end if;

  if p_type = 'numeric' then
    if v_n > 0 then return 'INVALID_SELECTION'; end if;
    if p_numeric is null or jsonb_typeof(p_numeric) = 'null' then return null; end if;
    if jsonb_typeof(p_numeric) not in ('string', 'number') or length(p_numeric #>> '{}') > 40
       or btrim(p_numeric #>> '{}') !~ '^-?\d+(\.\d+)?$' then
      return 'INVALID_NUMBER';
    end if;
    return null;
  end if;

  if p_numeric is not null and jsonb_typeof(p_numeric) <> 'null' then return 'INVALID_SELECTION'; end if;
  if p_type = 'single' and v_n > 1 then return 'TOO_MANY_OPTIONS'; end if;
  if v_n > 0 and exists (select 1 from unnest(v_ids) s
                          where not exists (select 1 from jsonb_array_elements(p_options) o where o ->> 'id' = s)) then
    return 'UNKNOWN_OPTION';
  end if;
  return null;
end $$;

-- Save up to 50 answers (ATT-07..09). Each entry: { item_id, selected: [option ids] | null, numeric: "2.5" | null,
-- not_known, marked, time_ms }. Returns the accepted item ids and the rejected ones with a reason; once the time
-- is up every entry is rejected with DEADLINE_PASSED and attempt_status says the attempt is closed.
create function public.student_save_answers(p_attempt_id uuid, p_nonce uuid, p_answers jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  a public.attempts;
  t public.tests;
  e jsonb;
  v_item uuid;
  v_problem text;
  i record;
  v_accepted jsonb := '[]'::jsonb;
  v_rejected jsonb := '[]'::jsonb;
begin
  if p_answers is null or jsonb_typeof(p_answers) <> 'array' then perform private.fail('INVALID_INPUT'); end if;
  if jsonb_array_length(p_answers) > 50 then perform private.fail('TOO_MANY_ANSWERS'); end if;
  if pg_column_size(p_answers) > 65536 then perform private.fail('PAYLOAD_TOO_LARGE'); end if;

  select * into a from private.my_attempt(p_attempt_id);
  perform private.require_session(a, p_nonce);
  if a.status <> 'in_progress' then
    select coalesce(jsonb_agg(jsonb_build_object('item_id', x ->> 'item_id', 'reason', 'DEADLINE_PASSED')), '[]'::jsonb)
      into v_rejected from jsonb_array_elements(p_answers) x;
    return jsonb_build_object('accepted', '[]'::jsonb, 'rejected', v_rejected, 'attempt_status', a.status, 'server_now', now());
  end if;
  select * into t from public.tests where id = a.test_id;

  for e in select * from jsonb_array_elements(p_answers) loop
    v_item := null;
    if jsonb_typeof(e) = 'object' and coalesce(e ->> 'item_id', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      v_item := (e ->> 'item_id')::uuid;
    end if;
    if v_item is null or not v_item = any (a.item_order) then
      v_rejected := v_rejected || jsonb_build_object('item_id', e ->> 'item_id', 'reason', 'UNKNOWN_ITEM');
      continue;
    end if;
    select q.type, v.options into i
      from public.test_items ti join public.questions q on q.id = ti.question_id
      join public.question_versions v on v.id = ti.question_version_id
     where ti.id = v_item;
    if jsonb_typeof(e -> 'not_known') not in ('boolean', 'null') and e ? 'not_known'
       or jsonb_typeof(e -> 'marked') not in ('boolean', 'null') and e ? 'marked' then
      v_problem := 'INVALID_INPUT';
    else
      v_problem := private.answer_problem(i.type, i.options, t.answer_not_known_option, e -> 'selected', e -> 'numeric',
                                          coalesce((e ->> 'not_known')::boolean, false));
    end if;
    if v_problem is not null then
      v_rejected := v_rejected || jsonb_build_object('item_id', v_item, 'reason', v_problem);
      continue;
    end if;

    insert into public.attempt_answers as aa (attempt_id, test_item_id, selected_option_ids, numeric_value, not_known,
                                              marked_for_review, time_spent_ms, saved_at)
    values (a.id, v_item,
            nullif((select array_agg(distinct s) from jsonb_array_elements_text(
                      case when jsonb_typeof(e -> 'selected') = 'array' then e -> 'selected' else '[]'::jsonb end) s), '{}'),
            case when jsonb_typeof(e -> 'numeric') in ('string', 'number') then btrim(e ->> 'numeric')::numeric end,
            coalesce((e ->> 'not_known')::boolean, false),
            coalesce((e ->> 'marked')::boolean, false),
            least(greatest(coalesce(case when (e ->> 'time_ms') ~ '^\d{1,8}$' then (e ->> 'time_ms')::int end, 0), 0), 86400000),
            now())
    on conflict (attempt_id, test_item_id) do update
       set selected_option_ids = excluded.selected_option_ids, numeric_value = excluded.numeric_value,
           not_known = excluded.not_known, marked_for_review = excluded.marked_for_review,
           time_spent_ms = least(aa.time_spent_ms + excluded.time_spent_ms, 86400000), saved_at = now();
    v_accepted := v_accepted || to_jsonb(v_item);
  end loop;

  return jsonb_build_object('accepted', v_accepted, 'rejected', v_rejected, 'attempt_status', a.status, 'server_now', now());
end $$;

-- Record up to 50 behaviour events (ATT-13). At most 2,000 per attempt; beyond that they are dropped quietly.
create function public.student_log_events(p_attempt_id uuid, p_nonce uuid, p_events jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  a public.attempts;
  v_n int;
begin
  if p_events is null or jsonb_typeof(p_events) <> 'array' then perform private.fail('INVALID_INPUT'); end if;
  if jsonb_array_length(p_events) > 50 then perform private.fail('TOO_MANY_EVENTS'); end if;
  if exists (select 1 from jsonb_array_elements(p_events) x
              where jsonb_typeof(x) <> 'object'
                 or coalesce(x ->> 'kind', '') not in ('focus_lost', 'fullscreen_exit', 'resume', 'copy_blocked', 'offline', 'online')
                 or (x ? 'meta' and (jsonb_typeof(x -> 'meta') <> 'object' or pg_column_size(x -> 'meta') > 1024))) then
    perform private.fail('INVALID_EVENT');
  end if;

  select * into a from private.my_attempt(p_attempt_id);
  perform private.require_session(a, p_nonce);
  if a.status <> 'in_progress' then
    return jsonb_build_object('logged', 0, 'attempt_status', a.status, 'server_now', now());
  end if;
  select count(*) into v_n from public.attempt_events where attempt_id = a.id;
  if v_n >= 2000 then
    return jsonb_build_object('logged', 0, 'attempt_status', a.status, 'server_now', now());
  end if;

  insert into public.attempt_events (attempt_id, kind, meta)
  select a.id, x ->> 'kind', coalesce(x -> 'meta', '{}'::jsonb)
    from jsonb_array_elements(p_events) x
   limit 2000 - v_n;
  get diagnostics v_n = row_count;
  return jsonb_build_object('logged', v_n, 'attempt_status', a.status, 'server_now', now());
end $$;

-- ---------------------------------------------------------------- submitting

-- Submit (ATT-10). Idempotent: a closed attempt just reports its status, whichever session asks. After the
-- grace it becomes auto_submitted. Nothing is graded here; instant-mode marking arrives with Phase 5.
create function public.student_submit(p_attempt_id uuid, p_nonce uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a public.attempts;
begin
  select * into a from private.my_attempt(p_attempt_id);
  if a.status = 'in_progress' then
    perform private.require_session(a, p_nonce);
    update public.attempts set status = 'submitted', submitted_at = now() where id = a.id returning * into a;
  end if;
  return jsonb_build_object('attempt_id', a.id, 'status', a.status, 'submitted_at', a.submitted_at, 'server_now', now());
end $$;

-- What a student sees after submitting. Before results are released (Phase 5): only that it is in, and how
-- many they answered. Never scores or keys.
create function public.student_get_result(p_attempt_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  a public.attempts;
  t public.tests;
begin
  select * into a from private.my_attempt(p_attempt_id);
  select * into t from public.tests where id = a.test_id;
  return jsonb_build_object(
    'attempt_id', a.id, 'test_id', t.id, 'test_title', t.title, 'status', a.status,
    'submitted_at', a.submitted_at, 'questions', cardinality(a.item_order),
    'answered', (select count(*) from public.attempt_answers aa where aa.attempt_id = a.id
                  and (aa.not_known or coalesce(cardinality(aa.selected_option_ids), 0) > 0 or aa.numeric_value is not null)),
    'results', 'awaiting',
    'server_now', now());
end $$;

-- ---------------------------------------------------------------- grants
revoke all on function public.student_dashboard(), public.student_test_overview(uuid), public.student_start_or_resume(uuid),
  public.student_resume_attempt(uuid), public.student_get_paper(uuid, uuid), public.student_save_answers(uuid, uuid, jsonb),
  public.student_log_events(uuid, uuid, jsonb), public.student_submit(uuid, uuid), public.student_get_result(uuid) from public, anon;
grant execute on function public.student_dashboard(), public.student_test_overview(uuid), public.student_start_or_resume(uuid),
  public.student_resume_attempt(uuid), public.student_get_paper(uuid, uuid), public.student_save_answers(uuid, uuid, jsonb),
  public.student_log_events(uuid, uuid, jsonb), public.student_submit(uuid, uuid), public.student_get_result(uuid) to authenticated;
