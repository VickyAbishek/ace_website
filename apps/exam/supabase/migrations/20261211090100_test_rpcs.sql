-- Phase 3: test builder, assignment, publish and preview RPCs (PLAN §7 staff RPCs, §8.5; TEST-PLAN TST).
--
-- Draft payload (save_test_draft; every key optional, absent keys keep their value):
-- { "title", "description", "instructions", "category_id", "mode": "exam|practice", "duration_minutes", "opens_at", "closes_at",
--   "late_entry_minutes", "max_attempts", "shuffle_questions", "shuffle_options", "solutions_visible", "evaluation_mode",
--   "marking_preset": "neet|ssc|gate|tnpsc|none|custom", "default_marks", "default_negative", "answer_not_known_option", "blank_penalty",
--   "sections": [{ "title", "instructions", "items": [{ "question_id", "marks"?, "negative_marks"? }] }] }
-- Marks of a named preset come from public.marking_presets(), never from the client; "custom" takes the four values given.

-- ---------------------------------------------------------------- marking presets (TST-05)
create function public.marking_presets() returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_array(
    jsonb_build_object('id', 'neet',  'label', 'NEET +4/−1',             'marks', 4,   'negative', 1,     'answer_not_known_option', false, 'blank_penalty', 0),
    jsonb_build_object('id', 'ssc',   'label', 'SSC +2/−0.5',            'marks', 2,   'negative', 0.5,   'answer_not_known_option', false, 'blank_penalty', 0),
    jsonb_build_object('id', 'gate',  'label', 'GATE ⅓ negative',        'marks', 1,   'negative', 0.333, 'answer_not_known_option', false, 'blank_penalty', 0),
    jsonb_build_object('id', 'tnpsc', 'label', 'TNPSC (E + blank −0.5)', 'marks', 1.5, 'negative', 0,     'answer_not_known_option', true,  'blank_penalty', 0.5),
    jsonb_build_object('id', 'none',  'label', 'No negative',            'marks', 1,   'negative', 0,     'answer_not_known_option', false, 'blank_penalty', 0));
$$;

-- ---------------------------------------------------------------- input helpers
-- A whole number in [min, max] from JSON (number or string), or null; anything else raises p_code.
create function private.int_in(p jsonb, p_min int, p_max int, p_code text) returns int
language plpgsql immutable set search_path = '' as $$
declare v numeric;
begin
  begin
    v := private.parse_number(p);
  exception when raise_exception then perform private.fail(p_code);
  end;
  if v is null then return null; end if;
  if v <> trunc(v) or v < p_min or v > p_max then perform private.fail(p_code); end if;
  return v::int;
end $$;

-- Marks: a number in [min, 1000] with at most 3 decimals, or null. p_positive also refuses 0.
create function private.marks_in(p jsonb, p_positive boolean) returns numeric
language plpgsql immutable set search_path = '' as $$
declare v numeric;
begin
  begin
    v := private.parse_number(p);
  exception when raise_exception then perform private.fail('INVALID_MARKS');
  end;
  if v is null then return null; end if;
  if v <> round(v, 3) or v < 0 or v > 1000 or (p_positive and v = 0) then perform private.fail('INVALID_MARKS'); end if;
  return v;
end $$;

-- The test row, locked, if the caller may change it (owner or admin). Not readable → NOT_FOUND (TST-04).
create function private.lock_editable_test(p_test_id uuid, p_me uuid) returns public.tests
language plpgsql security definer set search_path = '' as $$
declare v public.tests;
begin
  select * into v from public.tests where id = p_test_id for update;
  if not found then perform private.fail('NOT_FOUND'); end if;
  if v.owner_id <> p_me and not private.is_admin() then
    if private.can_read_test(v.id) then perform private.fail('FORBIDDEN', 'not the owner'); end if;
    perform private.fail('NOT_FOUND');
  end if;
  return v;
end $$;

create function private.require_draft(t public.tests) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if t.status <> 'draft' then perform private.fail('TEST_LOCKED', t.status::text); end if;
end $$;

-- Validate and apply the details/rules keys present in p to one test row.
create function private.apply_test_details(p_test_id uuid, p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  t public.tests;
  v_preset jsonb;
begin
  if jsonb_typeof(p) <> 'object' then perform private.fail('INVALID_INPUT'); end if;
  select * into t from public.tests where id = p_test_id;

  if p ? 'title' then
    t.title := private.clean_text(p, 'title', 200);
    if t.title is null then perform private.fail('TITLE_REQUIRED'); end if;
  end if;
  if p ? 'description' then t.description := private.clean_text(p, 'description', 2000); end if;
  if p ? 'instructions' then t.instructions := private.clean_text(p, 'instructions', 10000); end if;
  if p ? 'category_id' then
    t.category_id := nullif(p ->> 'category_id', '')::uuid;
    if t.category_id is not null
       and not exists (select 1 from public.exam_categories c where c.id = t.category_id and c.archived_at is null) then
      perform private.fail('UNKNOWN_CATEGORY');
    end if;
  end if;
  if p ? 'mode' then t.mode := (p ->> 'mode')::public.test_mode; end if;
  if p ? 'duration_minutes' then t.duration_minutes := private.int_in(p -> 'duration_minutes', 1, 1440, 'INVALID_DURATION'); end if;
  if p ? 'opens_at' then t.opens_at := nullif(p ->> 'opens_at', '')::timestamptz; end if;
  if p ? 'closes_at' then t.closes_at := nullif(p ->> 'closes_at', '')::timestamptz; end if;
  if p ? 'late_entry_minutes' then
    t.late_entry_minutes := private.int_in(p -> 'late_entry_minutes', 0, 1440, 'INVALID_LATE_ENTRY');
  end if;
  if p ? 'max_attempts' then t.max_attempts := private.int_in(p -> 'max_attempts', 1, 100, 'INVALID_ATTEMPTS'); end if;
  if p ? 'shuffle_questions' then t.shuffle_questions := coalesce((p ->> 'shuffle_questions')::boolean, false); end if;
  if p ? 'shuffle_options' then t.shuffle_options := coalesce((p ->> 'shuffle_options')::boolean, true); end if;
  if p ? 'solutions_visible' then t.solutions_visible := coalesce((p ->> 'solutions_visible')::boolean, true); end if;
  if p ? 'evaluation_mode' then t.evaluation_mode := (p ->> 'evaluation_mode')::public.evaluation_mode; end if;

  if p ? 'marking_preset' then t.marking_preset := p ->> 'marking_preset'; end if;
  if t.marking_preset = 'custom' then
    if p ? 'default_marks' then t.default_marks := coalesce(private.marks_in(p -> 'default_marks', true), 1); end if;
    if p ? 'default_negative' then t.default_negative := coalesce(private.marks_in(p -> 'default_negative', false), 0); end if;
    if p ? 'blank_penalty' then t.blank_penalty := coalesce(private.marks_in(p -> 'blank_penalty', false), 0); end if;
    if p ? 'answer_not_known_option' then
      t.answer_not_known_option := coalesce((p ->> 'answer_not_known_option')::boolean, false);
    end if;
  elsif p ? 'marking_preset' then
    select x into v_preset from jsonb_array_elements(public.marking_presets()) x where x ->> 'id' = t.marking_preset;
    if v_preset is null then perform private.fail('UNKNOWN_PRESET'); end if;
    t.default_marks := (v_preset ->> 'marks')::numeric;
    t.default_negative := (v_preset ->> 'negative')::numeric;
    t.blank_penalty := (v_preset ->> 'blank_penalty')::numeric;
    t.answer_not_known_option := (v_preset ->> 'answer_not_known_option')::boolean;
  end if;

  -- Practice is always marked on submit; an exam always has an attempt limit.
  if t.mode = 'practice' then t.evaluation_mode := 'instant'; end if;
  if t.mode = 'exam' and t.max_attempts is null then t.max_attempts := 1; end if;

  update public.tests
     set title = t.title, description = t.description, instructions = t.instructions, category_id = t.category_id,
         mode = t.mode, duration_minutes = t.duration_minutes, opens_at = t.opens_at, closes_at = t.closes_at,
         late_entry_minutes = t.late_entry_minutes, max_attempts = t.max_attempts,
         shuffle_questions = t.shuffle_questions, shuffle_options = t.shuffle_options, solutions_visible = t.solutions_visible,
         evaluation_mode = t.evaluation_mode, marking_preset = t.marking_preset, default_marks = t.default_marks,
         default_negative = t.default_negative, blank_penalty = t.blank_penalty, answer_not_known_option = t.answer_not_known_option
   where id = p_test_id;
exception
  when invalid_text_representation then perform private.fail('INVALID_INPUT');
  when invalid_datetime_format or datetime_field_overflow then perform private.fail('INVALID_TIME');
end $$;

-- Replace a draft's sections and items. Items pin the question's CURRENT version (drafts follow the bank).
create function private.replace_test_paper(p_test_id uuid, p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_sec jsonb;
  v_item jsonb;
  v_section_id uuid;
  v_spos int := 0;
  v_ipos int;
  v_total int := 0;
  v_q public.questions;
  v_dup text;
begin
  if jsonb_typeof(p) <> 'array' then perform private.fail('INVALID_INPUT'); end if;
  if jsonb_array_length(p) > 20 then perform private.fail('TOO_MANY_SECTIONS'); end if;
  if exists (select 1 from jsonb_array_elements(p) s
              where jsonb_typeof(s) <> 'object' or jsonb_typeof(coalesce(s -> 'items', '[]'::jsonb)) <> 'array') then
    perform private.fail('INVALID_INPUT');
  end if;
  select i ->> 'question_id' into v_dup
    from jsonb_array_elements(p) s, jsonb_array_elements(coalesce(s -> 'items', '[]'::jsonb)) i
   group by 1 having count(*) > 1 limit 1;
  if v_dup is not null then
    perform private.fail('DUPLICATE_QUESTION', coalesce((select 'Q-' || number from public.questions where id::text = v_dup), v_dup));
  end if;

  delete from public.test_items where test_id = p_test_id;
  delete from public.test_sections where test_id = p_test_id;

  for v_sec in select value from jsonb_array_elements(p) loop
    v_spos := v_spos + 1;
    insert into public.test_sections (test_id, title, position, instructions)
    values (p_test_id, coalesce(private.clean_text(v_sec, 'title', 120), 'Section ' || v_spos), v_spos,
            private.clean_text(v_sec, 'instructions', 2000))
    returning id into v_section_id;

    v_ipos := 0;
    for v_item in select value from jsonb_array_elements(coalesce(v_sec -> 'items', '[]'::jsonb)) loop
      v_ipos := v_ipos + 1;
      v_total := v_total + 1;
      if v_total > 500 then perform private.fail('TOO_MANY_ITEMS'); end if;
      select * into v_q from public.questions where id = (v_item ->> 'question_id')::uuid;
      if not found then perform private.fail('UNKNOWN_QUESTION'); end if;
      insert into public.test_items (test_id, section_id, position, question_id, question_version_id, marks, negative_marks)
      values (p_test_id, v_section_id, v_ipos, v_q.id, v_q.current_version_id,
              private.marks_in(v_item -> 'marks', true), private.marks_in(v_item -> 'negative_marks', false));
    end loop;
  end loop;
exception
  when invalid_text_representation then perform private.fail('INVALID_INPUT');
end $$;

-- Add assignments (never removes). Batches must be open; people must be active students.
create function private.add_assignments(p_test_id uuid, p_batch_ids jsonb, p_person_ids jsonb, p_actor uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_batches uuid[];
  v_people uuid[];
  v_added int;
begin
  if jsonb_typeof(coalesce(p_batch_ids, '[]'::jsonb)) <> 'array' or jsonb_typeof(coalesce(p_person_ids, '[]'::jsonb)) <> 'array' then
    perform private.fail('INVALID_INPUT');
  end if;
  v_batches := array(select distinct x::uuid from jsonb_array_elements_text(coalesce(p_batch_ids, '[]'::jsonb)) x);
  v_people := array(select distinct x::uuid from jsonb_array_elements_text(coalesce(p_person_ids, '[]'::jsonb)) x);
  if cardinality(v_batches) > 50 or cardinality(v_people) > 500 then perform private.fail('TOO_MANY_ASSIGNMENTS'); end if;
  if exists (select 1 from unnest(v_batches) b
              where not exists (select 1 from public.batches x where x.id = b and x.archived_at is null)) then
    perform private.fail('UNKNOWN_BATCH');
  end if;
  if exists (select 1 from unnest(v_people) pid
              where not exists (select 1 from public.people x where x.id = pid and x.role = 'student' and x.status = 'active')) then
    perform private.fail('UNKNOWN_STUDENT');
  end if;

  with ins as (
    insert into public.test_assignments (test_id, batch_id, created_by)
    select p_test_id, b, p_actor from unnest(v_batches) b
    on conflict (test_id, batch_id) do nothing returning 1
  ), ins2 as (
    insert into public.test_assignments (test_id, person_id, created_by)
    select p_test_id, pid, p_actor from unnest(v_people) pid
    on conflict (test_id, person_id) do nothing returning 1
  )
  select (select count(*) from ins) + (select count(*) from ins2) into v_added;
  return v_added;
exception
  when invalid_text_representation then perform private.fail('INVALID_INPUT');
end $$;

-- Why a test cannot be published yet: [{code, detail}], empty when it can (TST-01).
-- Keys and archive flags are read from each question's CURRENT version, which is what publishing pins.
create function private.publish_problems(p_test_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  t public.tests;
  v jsonb := '[]'::jsonb;
  v_list text;
begin
  select * into t from public.tests where id = p_test_id;

  if not exists (select 1 from public.test_items where test_id = t.id) then
    v := v || jsonb_build_object('code', 'NO_ITEMS', 'detail', '');
  end if;
  select string_agg(s.title, ', ' order by s.position) into v_list
    from public.test_sections s
   where s.test_id = t.id and not exists (select 1 from public.test_items i where i.section_id = s.id);
  if v_list is not null then v := v || jsonb_build_object('code', 'EMPTY_SECTION', 'detail', v_list); end if;

  select string_agg('Q-' || q.number, ', ' order by q.number) into v_list
    from public.test_items i join public.questions q on q.id = i.question_id
   where i.test_id = t.id and q.archived_at is not null;
  if v_list is not null then v := v || jsonb_build_object('code', 'ARCHIVED_QUESTION', 'detail', v_list); end if;

  select string_agg('Q-' || q.number, ', ' order by q.number) into v_list
    from public.test_items i join public.questions q on q.id = i.question_id
   where i.test_id = t.id and not exists (select 1 from private.question_keys k where k.version_id = q.current_version_id);
  if v_list is not null then v := v || jsonb_build_object('code', 'MISSING_KEY', 'detail', v_list); end if;

  if t.opens_at is null or (t.mode = 'exam' and t.closes_at is null) then
    v := v || jsonb_build_object('code', 'WINDOW_MISSING', 'detail', '');
  elsif t.closes_at is not null and t.closes_at <= t.opens_at then
    v := v || jsonb_build_object('code', 'WINDOW_INVALID', 'detail', '');
  elsif t.closes_at is not null and t.closes_at <= now() then
    v := v || jsonb_build_object('code', 'WINDOW_PAST', 'detail', '');
  end if;
  if t.mode = 'exam' and t.duration_minutes is null then
    v := v || jsonb_build_object('code', 'NO_DURATION', 'detail', '');
  end if;
  if not exists (select 1 from public.test_assignments where test_id = t.id) then
    v := v || jsonb_build_object('code', 'NO_ASSIGNMENT', 'detail', '');
  end if;
  return v;
end $$;

-- How often a question appears in non-draft tests, and when it was last scheduled (other than one test).
create function private.question_usage(p_question_id uuid, p_except_test uuid default null)
returns table (times_used int, last_used_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select count(distinct t.id)::int, max(coalesce(t.opens_at, t.published_at))
    from public.test_items ti join public.tests t on t.id = ti.test_id
   where ti.question_id = p_question_id and t.status <> 'draft' and t.id is distinct from p_except_test;
$$;

-- The bank summary of a question as the builder lists it (no key, no explanation).
create function private.question_brief(p_question_id uuid, p_version_id uuid, p_except_test uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'question_id', q.id, 'number', q.number, 'type', q.type, 'difficulty', q.difficulty,
    'stem', left(v.stem, 200), 'has_tamil', v.stem_ta is not null,
    'subject', s.name::text, 'topic', tp.name::text, 'archived', q.archived_at is not null,
    'version_no', v.version_no, 'current_version_no', cv.version_no,
    'times_used', u.times_used, 'last_used_at', u.last_used_at)
    from public.questions q
    join public.question_versions v on v.id = coalesce(p_version_id, q.current_version_id)
    join public.question_versions cv on cv.id = q.current_version_id
    join public.subjects s on s.id = q.subject_id
    left join public.topics tp on tp.id = q.topic_id
    cross join lateral private.question_usage(q.id, p_except_test) u
   where q.id = p_question_id;
$$;

-- Derived phase for lists and banners: draft, scheduled, open, closed or archived.
create function private.test_phase(t public.tests) returns text
language sql stable set search_path = '' as $$
  select case
    when t.status = 'draft' then 'draft'
    when t.status = 'archived' then 'archived'
    when t.opens_at > now() then 'scheduled'
    when t.closes_at is null or t.closes_at > now() then 'open'
    else 'closed' end;
$$;

-- ---------------------------------------------------------------- builder RPCs
create function public.create_test(p_details jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  v_id uuid;
  v_title text := private.clean_text(coalesce(p_details, '{}'::jsonb), 'title', 200);
begin
  if v_title is null then perform private.fail('TITLE_REQUIRED'); end if;
  if coalesce(p_details, '{}'::jsonb) ? 'sections' then perform private.fail('INVALID_INPUT'); end if;
  insert into public.tests (title, owner_id) values (v_title, v_me) returning id into v_id;
  perform private.apply_test_details(v_id, p_details);
  insert into public.test_sections (test_id, title, position) values (v_id, 'Section 1', 1);
  perform private.audit(v_me, 'TEST_CREATED', 'tests', v_id, jsonb_build_object('title', v_title));
  return jsonb_build_object('test_id', v_id, 'server_now', now());
end $$;

-- Save any part of a draft (TST-04: owner or admin only; TST-02: drafts only).
create function public.save_test_draft(p_test_id uuid, p_draft jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  t public.tests := private.lock_editable_test(p_test_id, v_me);
begin
  perform private.require_draft(t);
  if p_draft is null or jsonb_typeof(p_draft) <> 'object' then perform private.fail('INVALID_INPUT'); end if;
  perform private.apply_test_details(t.id, p_draft - 'sections');
  if p_draft ? 'sections' then perform private.replace_test_paper(t.id, p_draft -> 'sections'); end if;
  perform private.audit(v_me, 'TEST_EDITED', 'tests', t.id,
    jsonb_build_object('keys', (select jsonb_agg(k) from jsonb_object_keys(p_draft) k)));
  return jsonb_build_object('test_id', t.id, 'server_now', now());
end $$;

-- Replace a draft's assignments (TST-06). After publishing, use update_published_test (add only).
create function public.set_test_assignments(p_test_id uuid, p_batch_ids jsonb, p_person_ids jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  t public.tests := private.lock_editable_test(p_test_id, v_me);
  v_n int;
begin
  perform private.require_draft(t);
  delete from public.test_assignments where test_id = t.id;
  v_n := private.add_assignments(t.id, p_batch_ids, p_person_ids, v_me);
  perform private.audit(v_me, 'TEST_ASSIGNED', 'tests', t.id,
    jsonb_build_object('batch_ids', p_batch_ids, 'person_ids', p_person_ids));
  return jsonb_build_object('test_id', t.id, 'assignments', v_n, 'server_now', now());
end $$;

create function public.test_publish_checklist(p_test_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  v_problems jsonb;
begin
  if not private.can_read_test(p_test_id) then perform private.fail('NOT_FOUND'); end if;
  v_problems := private.publish_problems(p_test_id);
  return jsonb_build_object('ok', jsonb_array_length(v_problems) = 0, 'problems', v_problems, 'server_now', now());
end $$;

-- Publish: re-pin every item to its question's current version, check, freeze marks, lock (TST-01, TST-02).
create function public.publish_test(p_test_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  t public.tests := private.lock_editable_test(p_test_id, v_me);
  v_problems jsonb;
begin
  if t.status <> 'draft' then perform private.fail('INVALID_STATE', t.status::text); end if;
  update public.test_items ti set question_version_id = q.current_version_id
    from public.questions q
   where q.id = ti.question_id and ti.test_id = t.id and ti.question_version_id <> q.current_version_id;
  v_problems := private.publish_problems(t.id);
  if jsonb_array_length(v_problems) > 0 then
    perform private.fail('PUBLISH_BLOCKED', (select string_agg(x ->> 'code', ',') from jsonb_array_elements(v_problems) x));
  end if;
  update public.test_items
     set marks = coalesce(marks, t.default_marks), negative_marks = coalesce(negative_marks, t.default_negative)
   where test_id = t.id;
  update public.tests set status = 'published', published_at = now() where id = t.id;
  perform private.audit(v_me, 'TEST_PUBLISHED', 'tests', t.id, jsonb_build_object(
    'title', t.title, 'items', (select count(*) from public.test_items where test_id = t.id)));
  return jsonb_build_object('test_id', t.id, 'server_now', now());
end $$;

-- What may change after publishing (TST-03): texts, a later close, evaluation mode before anyone starts,
-- solutions visibility, and new assignments. Anything else is TEST_LOCKED with the key named.
create function public.update_published_test(p_test_id uuid, p_patch jsonb) returns jsonb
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
                   'add_batch_ids', 'add_person_ids');
  if v_bad is not null then perform private.fail('TEST_LOCKED', v_bad); end if;

  if p_patch ? 'closes_at' then
    begin
      v_close := nullif(p_patch ->> 'closes_at', '')::timestamptz;
    exception when invalid_datetime_format or datetime_field_overflow then perform private.fail('INVALID_TIME');
    end;
    if v_close is null and t.mode = 'exam' then perform private.fail('WINDOW_INVALID'); end if;
    if v_close is not null and (v_close <= now() or v_close <= t.opens_at) then perform private.fail('WINDOW_INVALID'); end if;
    -- Once the test has opened, the close can only move later: students already writing keep their time.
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

-- Only never-published drafts can be deleted; the guard trigger refuses the rest.
create function public.delete_test(p_test_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  t public.tests := private.lock_editable_test(p_test_id, v_me);
begin
  perform private.require_draft(t);
  delete from public.tests where id = t.id;
  perform private.audit(v_me, 'TEST_DELETED', 'tests', t.id, jsonb_build_object('title', t.title));
  return jsonb_build_object('ok', true, 'server_now', now());
end $$;

-- Archive hides a test from lists; restoring returns it to published (or draft if it never was).
create function public.set_test_archived(p_test_id uuid, p_archived boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  t public.tests := private.lock_editable_test(p_test_id, v_me);
begin
  if p_archived is null then perform private.fail('INVALID_INPUT'); end if;
  if (t.status = 'archived') = p_archived then return jsonb_build_object('ok', true, 'changed', false, 'server_now', now()); end if;
  if p_archived and private.test_phase(t) = 'open' then perform private.fail('TEST_IS_OPEN'); end if;
  update public.tests
     set status = case when p_archived then 'archived'::public.test_status
                       when t.published_at is null then 'draft'::public.test_status
                       else 'published'::public.test_status end
   where id = t.id;
  perform private.audit(v_me, case when p_archived then 'TEST_ARCHIVED' else 'TEST_RESTORED' end, 'tests', t.id,
    jsonb_build_object('title', t.title));
  return jsonb_build_object('ok', true, 'changed', true, 'server_now', now());
end $$;

-- A new draft owned by the caller with the same settings and paper (current versions), no window or assignments.
create function public.duplicate_test(p_test_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  t public.tests;
  v_id uuid;
  v_sec public.test_sections;
  v_new_sec uuid;
begin
  select * into t from public.tests where id = p_test_id;
  if not found or not private.can_read_test(t.id) then perform private.fail('NOT_FOUND'); end if;
  insert into public.tests (title, description, instructions, owner_id, category_id, mode, duration_minutes, late_entry_minutes,
                            max_attempts, shuffle_questions, shuffle_options, marking_preset, default_marks, default_negative,
                            answer_not_known_option, blank_penalty, evaluation_mode, solutions_visible)
  values (left('Copy of ' || t.title, 200), t.description, t.instructions, v_me, t.category_id, t.mode, t.duration_minutes,
          t.late_entry_minutes, t.max_attempts, t.shuffle_questions, t.shuffle_options, t.marking_preset, t.default_marks,
          t.default_negative, t.answer_not_known_option, t.blank_penalty, t.evaluation_mode, t.solutions_visible)
  returning id into v_id;
  for v_sec in select * from public.test_sections where test_id = t.id order by position loop
    insert into public.test_sections (test_id, title, position, instructions)
    values (v_id, v_sec.title, v_sec.position, v_sec.instructions) returning id into v_new_sec;
    insert into public.test_items (test_id, section_id, position, question_id, question_version_id, marks, negative_marks)
    select v_id, v_new_sec, i.position, i.question_id, q.current_version_id,
           case when t.status = 'draft' then i.marks
                when i.marks is distinct from t.default_marks then i.marks end,
           case when t.status = 'draft' then i.negative_marks
                when i.negative_marks is distinct from t.default_negative then i.negative_marks end
      from public.test_items i join public.questions q on q.id = i.question_id
     where i.section_id = v_sec.id;
  end loop;
  perform private.audit(v_me, 'TEST_DUPLICATED', 'tests', v_id, jsonb_build_object('from', t.id, 'title', t.title));
  return jsonb_build_object('test_id', v_id, 'server_now', now());
end $$;

-- ---------------------------------------------------------------- reading
-- Everything the builder needs for one test.
create function public.get_test(p_test_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  t public.tests;
begin
  select * into t from public.tests where id = p_test_id;
  if not found or not private.can_read_test(t.id) then perform private.fail('NOT_FOUND'); end if;
  return jsonb_build_object(
    'test', to_jsonb(t) - 'evaluated_by' || jsonb_build_object(
      'phase', private.test_phase(t),
      'can_edit', t.owner_id = v_me or private.is_admin(),
      'owner_name', (select full_name from public.people where id = t.owner_id),
      'category_name', (select name::text from public.exam_categories where id = t.category_id)),
    'sections', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', s.id, 'title', s.title, 'instructions', s.instructions, 'position', s.position,
               'items', coalesce((
                 select jsonb_agg(jsonb_build_object(
                          'id', i.id, 'marks', i.marks, 'negative_marks', i.negative_marks, 'status', i.status,
                          'question', private.question_brief(i.question_id, i.question_version_id, t.id))
                        order by i.position)
                   from public.test_items i where i.section_id = s.id), '[]'::jsonb))
             order by s.position)
        from public.test_sections s where s.test_id = t.id), '[]'::jsonb),
    'assignments', jsonb_build_object(
      'batches', coalesce((
        select jsonb_agg(jsonb_build_object('id', b.id, 'name', b.name,
                 'students', (select count(*) from public.batch_members bm join public.people p on p.id = bm.person_id
                               where bm.batch_id = b.id and p.role = 'student' and p.status = 'active')) order by b.name)
          from public.test_assignments a join public.batches b on b.id = a.batch_id where a.test_id = t.id), '[]'::jsonb),
      'people', coalesce((
        select jsonb_agg(jsonb_build_object('id', p.id, 'full_name', p.full_name, 'roll_no', p.roll_no) order by p.full_name)
          from public.test_assignments a join public.people p on p.id = a.person_id where a.test_id = t.id), '[]'::jsonb)),
    'overrides', (select count(*) from public.test_person_overrides o where o.test_id = t.id),
    'checklist', case when t.status = 'draft' then private.publish_problems(t.id) else '[]'::jsonb end,
    'server_now', now());
end $$;

-- Test list (PLAN §8.5). p_filters: { status: draft|published|archived, q, mine: bool }.
create function public.list_tests(p_filters jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  f jsonb := coalesce(p_filters, '{}'::jsonb);
  v_q text := nullif(btrim(left(f ->> 'q', 200)), '');
begin
  return jsonb_build_object('rows', coalesce((
    select jsonb_agg(r order by r.sort_at desc nulls last)
      from (
        select t.id, t.title, t.status, private.test_phase(t) as phase, t.mode, t.opens_at, t.closes_at, t.duration_minutes,
               t.evaluation_mode, c.name::text as category, p.full_name as owner_name,
               t.owner_id = v_me or private.is_admin() as can_edit,
               (select count(*) from public.test_items i where i.test_id = t.id)::int as items,
               (select coalesce(sum(coalesce(i.marks, t.default_marks)), 0) from public.test_items i where i.test_id = t.id) as total_marks,
               (select coalesce(jsonb_agg(b.name order by b.name), '[]'::jsonb)
                  from public.test_assignments a join public.batches b on b.id = a.batch_id where a.test_id = t.id) as batches,
               (select count(*) from public.test_assignments a where a.test_id = t.id and a.person_id is not null)::int as people,
               coalesce(t.opens_at, t.updated_at) as sort_at
          from public.tests t
          left join public.exam_categories c on c.id = t.category_id
          join public.people p on p.id = t.owner_id
         where private.can_read_test(t.id)
           and (case when f ->> 'status' in ('draft', 'published', 'archived') then t.status::text = f ->> 'status'
                     else t.status <> 'archived' end)
           and (v_q is null or t.title ilike '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%')
           and (coalesce(f ->> 'mine', '') <> 'true' or t.owner_id = v_me)
         limit 500
      ) r), '[]'::jsonb), 'server_now', now());
end $$;

-- Paper as a student would see it, without keys or explanations; creates nothing (TST-07).
create function public.preview_test(p_test_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  t public.tests;
begin
  select * into t from public.tests where id = p_test_id;
  if not found or not private.can_read_test(t.id) then perform private.fail('NOT_FOUND'); end if;
  return jsonb_build_object(
    'test', jsonb_build_object('id', t.id, 'title', t.title, 'instructions', t.instructions, 'mode', t.mode,
              'duration_minutes', t.duration_minutes, 'opens_at', t.opens_at, 'closes_at', t.closes_at,
              'answer_not_known_option', t.answer_not_known_option, 'blank_penalty', t.blank_penalty,
              'shuffle_questions', t.shuffle_questions, 'shuffle_options', t.shuffle_options),
    'sections', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title, 'instructions', s.instructions) order by s.position)
                            from public.test_sections s where s.test_id = t.id), '[]'::jsonb),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', i.id, 'section_id', i.section_id, 'type', q.type, 'stem', v.stem, 'stem_ta', v.stem_ta,
               'options', (select coalesce(jsonb_agg(jsonb_build_object('id', o ->> 'id', 'text', o ->> 'text', 'text_ta', o ->> 'text_ta')
                                                     order by ord), '[]'::jsonb)
                             from jsonb_array_elements(v.options) with ordinality x(o, ord)),
               'media', to_jsonb(v.media),
               'marks', coalesce(i.marks, t.default_marks), 'negative_marks', coalesce(i.negative_marks, t.default_negative))
             order by s.position, i.position)
        from public.test_items i
        join public.test_sections s on s.id = i.section_id
        join public.questions q on q.id = i.question_id
        join public.question_versions v
          on v.id = case when t.status = 'draft' then q.current_version_id else i.question_version_id end
       where i.test_id = t.id), '[]'::jsonb),
    'server_now', now());
end $$;

-- ---------------------------------------------------------------- people and overrides
-- Active students to assign by name, email or roll number (staff; at least 2 characters; 20 results).
create function public.search_assignable_students(p_q text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  v_q text := nullif(btrim(left(p_q, 100)), '');
  v_like text;
begin
  if v_q is null or length(v_q) < 2 then return jsonb_build_object('rows', '[]'::jsonb, 'server_now', now()); end if;
  v_like := '%' || replace(replace(replace(lower(v_q), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  return jsonb_build_object('rows', coalesce((
    select jsonb_agg(r) from (
      select p.id, p.full_name, p.roll_no, p.email::text as email,
             coalesce((select jsonb_agg(b.name order by b.name) from public.batch_members bm
                         join public.batches b on b.id = bm.batch_id where bm.person_id = p.id), '[]'::jsonb) as batches
        from public.people p
       where p.role = 'student' and p.status = 'active'
         and (lower(p.full_name) like v_like or lower(p.email::text) like v_like or lower(coalesce(p.roll_no, '')) like v_like)
       order by p.full_name limit 20) r), '[]'::jsonb), 'server_now', now());
end $$;

-- Everyone a test reaches, with how and any override (for the overrides dialog).
create function public.test_assignees(p_test_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := private.require_staff();
begin
  if not private.can_read_test(p_test_id) then perform private.fail('NOT_FOUND'); end if;
  return jsonb_build_object('rows', coalesce((
    select jsonb_agg(r order by r.full_name) from (
      select p.id, p.full_name, p.roll_no,
             (select jsonb_agg(v order by v) from (
                select b.name::text v from public.test_assignments a
                  join public.batch_members bm on bm.batch_id = a.batch_id
                  join public.batches b on b.id = a.batch_id
                 where a.test_id = p_test_id and bm.person_id = p.id
                union all
                select 'Direct' from public.test_assignments a where a.test_id = p_test_id and a.person_id = p.id) via) as via,
             (select to_jsonb(o) - 'test_id' - 'person_id' - 'changed_by'
                from public.test_person_overrides o where o.test_id = p_test_id and o.person_id = p.id) as override
        from public.people p
       where p.role = 'student' and p.status = 'active' and private.is_assigned(p_test_id, p.id)) r), '[]'::jsonb),
    'server_now', now());
end $$;

-- One student's own window, extra minutes and extra attempts (TST-10). Allowed on drafts and published tests.
-- p_override: { opens_at?, closes_at?, extra_minutes?, extra_attempts?, reason }
create function public.set_person_override(p_test_id uuid, p_person_id uuid, p_override jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  t public.tests := private.lock_editable_test(p_test_id, v_me);
  o jsonb := coalesce(p_override, '{}'::jsonb);
  v_opens timestamptz;
  v_closes timestamptz;
  v_reason text := private.clean_text(coalesce(p_override, '{}'::jsonb), 'reason', 300);
  v_extra int := coalesce(private.int_in(o -> 'extra_minutes', 0, 1440, 'INVALID_EXTRA_TIME'), 0);
  v_attempts int := coalesce(private.int_in(o -> 'extra_attempts', 0, 20, 'INVALID_ATTEMPTS'), 0);
begin
  if t.status = 'archived' then perform private.fail('INVALID_STATE', 'archived'); end if;
  if v_reason is null then perform private.fail('REASON_REQUIRED'); end if;
  if not private.is_assigned(t.id, p_person_id) then perform private.fail('NOT_ASSIGNED'); end if;
  begin
    v_opens := nullif(o ->> 'opens_at', '')::timestamptz;
    v_closes := nullif(o ->> 'closes_at', '')::timestamptz;
  exception when invalid_datetime_format or datetime_field_overflow then perform private.fail('INVALID_TIME');
  end;
  if coalesce(v_closes, t.closes_at) <= coalesce(v_opens, t.opens_at) then perform private.fail('WINDOW_INVALID'); end if;
  if v_opens is null and v_closes is null and v_extra = 0 and v_attempts = 0 then perform private.fail('OVERRIDE_EMPTY'); end if;

  insert into public.test_person_overrides (test_id, person_id, opens_at, closes_at, extra_minutes, extra_attempts, reason, changed_by, changed_at)
  values (t.id, p_person_id, v_opens, v_closes, v_extra, v_attempts, v_reason, v_me, now())
  on conflict (test_id, person_id) do update
    set opens_at = excluded.opens_at, closes_at = excluded.closes_at, extra_minutes = excluded.extra_minutes,
        extra_attempts = excluded.extra_attempts, reason = excluded.reason, changed_by = excluded.changed_by, changed_at = now();
  perform private.audit(v_me, 'TEST_OVERRIDE_SET', 'tests', t.id, jsonb_build_object(
    'person_id', p_person_id, 'opens_at', v_opens, 'closes_at', v_closes, 'extra_minutes', v_extra,
    'extra_attempts', v_attempts, 'reason', v_reason));
  return jsonb_build_object('ok', true, 'server_now', now());
end $$;

create function public.clear_person_override(p_test_id uuid, p_person_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  t public.tests := private.lock_editable_test(p_test_id, v_me);
begin
  delete from public.test_person_overrides where test_id = t.id and person_id = p_person_id;
  if found then
    perform private.audit(v_me, 'TEST_OVERRIDE_CLEARED', 'tests', t.id, jsonb_build_object('person_id', p_person_id));
  end if;
  return jsonb_build_object('ok', true, 'server_now', now());
end $$;

grant execute on function
  public.marking_presets(), public.create_test(jsonb), public.save_test_draft(uuid, jsonb),
  public.set_test_assignments(uuid, jsonb, jsonb), public.test_publish_checklist(uuid), public.publish_test(uuid),
  public.update_published_test(uuid, jsonb), public.delete_test(uuid), public.set_test_archived(uuid, boolean),
  public.duplicate_test(uuid), public.get_test(uuid), public.list_tests(jsonb), public.preview_test(uuid),
  public.search_assignable_students(text), public.test_assignees(uuid),
  public.set_person_override(uuid, uuid, jsonb), public.clear_person_override(uuid, uuid)
to authenticated;
