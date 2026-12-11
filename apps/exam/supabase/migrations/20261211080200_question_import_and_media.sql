-- Phase 2: question import (PLAN §8.4, TEST-PLAN IMP) and the private media bucket (PLAN §6.10).

-- ---------------------------------------------------------------- import
-- One row, as the browser parser sends it (file defaults already applied, legacy headers already mapped):
-- { "type", "categories": [names], "subject": name, "topic"?: name, "difficulty"?, "tags"?: [..],
--   "stem", "stem_ta"?, "options": [{ "text", "text_ta"? }]   -- positional: index 0 = column A … 5 = F
--   "correct"?: "B" | "A;C", "numeric_min"?, "numeric_max"?, "explanation"?, "explanation_ta"?, "fixed_order"?: bool }
-- Names match case-insensitively. (With search_path = '' citext's own "=" is not visible, so compare lower() text.)
-- Errors are codes, optionally with ":detail" (the UI words them). Warnings never block a commit.

create function private.import_row_payload(r jsonb, p_create_topics boolean, out payload jsonb, out errors text[], out new_topic text)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_type text := lower(btrim(coalesce(r ->> 'type', '')));
  v_subject public.subjects;
  v_topic_id uuid;
  v_topic_name text := nullif(btrim(coalesce(r ->> 'topic', '')), '');
  v_cat_names text[];
  v_cat_ids uuid[];
  v_unknown text[];
  v_letters text[];
  v_options jsonb := '[]'::jsonb;
  v_slot jsonb;
  v_i int := 0;
  v_letter text;
begin
  errors := '{}';
  v_type := case
    when v_type in ('', 'single', 'single correct', 'mcq') then 'single'
    when v_type in ('multiple', 'multiple correct', 'msq') then 'multiple'
    when v_type in ('numeric', 'nat', 'number') then 'numeric'
    else v_type end;
  if v_type not in ('single', 'multiple', 'numeric') then errors := errors || ('INVALID_TYPE:' || v_type); end if;

  select * into v_subject from public.subjects
   where lower(name::text) = lower(nullif(btrim(coalesce(r ->> 'subject', '')), '')) and archived_at is null;
  if v_subject.id is null then
    errors := errors || ('UNKNOWN_SUBJECT:' || coalesce(nullif(btrim(r ->> 'subject'), ''), '(blank)'));
  elsif v_topic_name is not null then
    select id into v_topic_id from public.topics
     where subject_id = v_subject.id and lower(name::text) = lower(v_topic_name) and archived_at is null;
    if v_topic_id is null then
      if p_create_topics then new_topic := v_topic_name;
      else errors := errors || ('UNKNOWN_TOPIC:' || v_topic_name);
      end if;
    end if;
  end if;

  v_cat_names := case when jsonb_typeof(r -> 'categories') = 'array'
    then array(select distinct btrim(c) from jsonb_array_elements_text(r -> 'categories') c where btrim(c) <> '') else '{}' end;
  select coalesce(array_agg(e.id) filter (where e.id is not null), '{}'), coalesce(array_agg(n) filter (where e.id is null), '{}')
    into v_cat_ids, v_unknown
    from unnest(v_cat_names) n
    left join public.exam_categories e on lower(e.name::text) = lower(n) and e.archived_at is null;
  if cardinality(v_unknown) > 0 then errors := errors || ('UNKNOWN_CATEGORY:' || array_to_string(v_unknown, ';')); end if;

  -- Options are positional (A-F). Empty slots are skipped, but a key letter pointing at one is an error.
  -- "B", "A;C", "a, c", "Option B" all work.
  v_letters := array(select distinct regexp_replace(upper(l), '^OPTION_?', '')
                       from regexp_split_to_table(btrim(coalesce(r ->> 'correct', '')), '[;,|/[:space:]]+') l
                      where btrim(l) <> '' and upper(btrim(l)) <> 'OPTION');
  if v_type <> 'numeric' then
    if exists (select 1 from unnest(v_letters) l where l !~ '^[A-F]$') then
      errors := errors || ('CORRECT_INVALID:' || coalesce(r ->> 'correct', ''));
    end if;
    if cardinality(v_letters) = 0 then errors := errors || 'CORRECT_MISSING'::text; end if;
    for v_slot in select value from jsonb_array_elements(case when jsonb_typeof(r -> 'options') = 'array' then r -> 'options' else '[]'::jsonb end) loop
      v_letter := chr(65 + v_i);
      v_i := v_i + 1;
      if nullif(btrim(coalesce(v_slot ->> 'text', '')), '') is null then
        if v_letter = any (v_letters) then errors := errors || ('CORRECT_EMPTY_OPTION:' || v_letter); end if;
        continue;
      end if;
      v_options := v_options || jsonb_build_array(jsonb_build_object(
        'text', v_slot ->> 'text', 'text_ta', v_slot ->> 'text_ta', 'correct', v_letter = any (v_letters)));
    end loop;
    if exists (select 1 from unnest(v_letters) l where l ~ '^[A-F]$' and ascii(l) - 65 >= v_i) then
      errors := errors || ('CORRECT_EMPTY_OPTION:' || (select string_agg(l, ';') from unnest(v_letters) l where ascii(l) - 65 >= v_i));
    end if;
  end if;

  payload := jsonb_build_object(
    'type', v_type, 'subject_id', v_subject.id, 'topic_id', v_topic_id, 'difficulty', r -> 'difficulty',
    'tags', coalesce(r -> 'tags', '[]'::jsonb), 'category_ids', to_jsonb(v_cat_ids),
    'stem', r ->> 'stem', 'stem_ta', r ->> 'stem_ta', 'explanation', r ->> 'explanation', 'explanation_ta', r ->> 'explanation_ta',
    'fixed_option_order', coalesce((r ->> 'fixed_order')::boolean, false), 'options', v_options,
    'numeric_min', r -> 'numeric_min', 'numeric_max', r -> 'numeric_max');
exception when invalid_text_representation then
  errors := errors || 'ROW_INVALID'::text;
end $$;

create function public.import_questions(p_rows jsonb, p_dry_run boolean default true, p_options jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  v_skip_dupes boolean := coalesce((p_options ->> 'skip_duplicates')::boolean, true);
  v_create_topics boolean := coalesce((p_options ->> 'create_missing_topics')::boolean, false);
  v_filename text := left(nullif(btrim(p_options ->> 'filename'), ''), 255);
  v_total int;
  v_row jsonb;
  v_i int := 0;
  v_prep record;
  v_norm jsonb;
  v_errors text[];
  v_hash text;
  v_detail text;
  v_dupe_of bigint;
  v_seen jsonb := '{}'::jsonb;
  v_status text;
  v_report jsonb := '[]'::jsonb;
  v_plan jsonb := '[]'::jsonb;
  v_ok int := 0; v_failed int := 0; v_dupes int := 0; v_skipped int := 0;
  v_item jsonb;
  v_topic_id uuid;
  v_job uuid;
  v_q public.questions;
begin
  if v_create_topics and not private.is_admin() then perform private.fail('FORBIDDEN', 'only admins create topics'); end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then perform private.fail('INVALID_INPUT'); end if;
  v_total := jsonb_array_length(p_rows);
  if v_total not between 1 and 2000 then perform private.fail('INVALID_INPUT', 'between 1 and 2000 rows'); end if;

  for v_row in select value from jsonb_array_elements(p_rows) loop
    v_i := v_i + 1;
    v_norm := null;
    v_dupe_of := null;
    if jsonb_typeof(v_row) <> 'object' then
      v_report := v_report || jsonb_build_array(jsonb_build_object('row', v_i, 'status', 'error', 'errors', jsonb_build_array('ROW_INVALID')));
      v_failed := v_failed + 1;
      continue;
    end if;

    v_prep := private.import_row_payload(v_row, v_create_topics);
    v_errors := v_prep.errors;
    if cardinality(v_errors) = 0 then
      begin
        v_norm := private.normalise_question(v_prep.payload);
      exception when sqlstate 'P0001' then
        get stacked diagnostics v_detail = pg_exception_detail;
        v_errors := v_errors || (sqlerrm || case when coalesce(v_detail, '') <> '' then ':' || v_detail else '' end);
      end;
    end if;

    if cardinality(v_errors) > 0 then
      v_status := 'error';
      v_failed := v_failed + 1;
    else
      v_hash := private.question_hash(v_norm ->> 'stem', v_norm -> 'options');
      select number into v_dupe_of from public.questions
       where content_hash = v_hash and archived_at is null order by number limit 1;
      if v_dupe_of is not null or v_seen ? v_hash then
        v_status := 'duplicate';
        v_dupes := v_dupes + 1;
      else
        v_status := 'ready';
      end if;
      if not (v_status = 'duplicate' and v_skip_dupes) then
        v_ok := v_ok + 1;
        v_plan := v_plan || jsonb_build_array(jsonb_build_object('n', v_norm, 'new_topic', v_prep.new_topic,
                                                                  'subject_id', v_norm ->> 'subject_id'));
      else
        v_skipped := v_skipped + 1;
      end if;
    end if;

    v_report := v_report || jsonb_build_array(jsonb_build_object(
      'row', v_i, 'status', v_status, 'errors', to_jsonb(v_errors),
      'duplicate_of', v_dupe_of, 'duplicate_in_file', case when v_status = 'duplicate' then (v_seen ->> v_hash)::int end,
      'new_topic', v_prep.new_topic, 'stem', left(coalesce(v_row ->> 'stem', ''), 160), 'type', v_prep.payload ->> 'type'));
    if v_hash is not null and v_status <> 'error' and not v_seen ? v_hash then
      v_seen := v_seen || jsonb_build_object(v_hash, v_i);
    end if;
    v_hash := null;
  end loop;

  if p_dry_run or v_failed > 0 then
    return jsonb_build_object('committed', false, 'dry_run', p_dry_run,
      'summary', jsonb_build_object('total', v_total, 'ready', v_ok, 'duplicates', v_dupes, 'skipped', v_skipped, 'errors', v_failed),
      'rows', v_report, 'server_now', now());
  end if;

  for v_item in select value from jsonb_array_elements(v_plan) loop
    v_norm := v_item -> 'n';
    if v_item ->> 'new_topic' is not null then
      insert into public.topics (subject_id, name) values ((v_item ->> 'subject_id')::uuid, v_item ->> 'new_topic')
      on conflict (subject_id, name) do update set name = excluded.name
      returning id into v_topic_id;
      v_norm := v_norm || jsonb_build_object('topic_id', v_topic_id);
    end if;
    v_q := private.insert_question(v_norm, v_me);
  end loop;

  insert into public.import_jobs (kind, filename, created_by, rows_total, rows_ok, rows_failed, rows_skipped, report, committed)
  values ('questions', v_filename, v_me, v_total, v_ok, 0, v_skipped, jsonb_build_object('rows', v_report), true)
  returning id into v_job;
  perform private.audit(v_me, 'QUESTIONS_IMPORTED', 'import_jobs', v_job,
    jsonb_build_object('imported', v_ok, 'skipped', v_skipped, 'total', v_total));

  return jsonb_build_object('committed', true, 'dry_run', false, 'job_id', v_job,
    'summary', jsonb_build_object('total', v_total, 'ready', v_ok, 'duplicates', v_dupes, 'skipped', v_skipped, 'errors', 0),
    'rows', v_report, 'server_now', now());
end $$;

grant execute on function public.import_questions(jsonb, boolean, jsonb) to authenticated;

-- ---------------------------------------------------------------- media (PLAN §6.10, QB-11)
-- Private bucket; the storage API enforces the size and type limits below. Object names are random
-- UUIDs plus an extension, so a file name never hints at an answer.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('question-media', 'question-media', false, 1048576, array['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

-- Who may see a media object. Staff for now; Phase 4 adds students during their own attempt, and
-- Phase 5 after solutions are visible.
create function private.can_view_media(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_staff();
$$;
grant execute on function private.can_view_media(text) to authenticated;

create policy question_media_insert_staff on storage.objects for insert to authenticated
  with check (
    bucket_id = 'question-media'
    and (select private.is_staff())
    and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp|gif)$'
  );
create policy question_media_select on storage.objects for select to authenticated
  using (bucket_id = 'question-media' and private.can_view_media(name));
