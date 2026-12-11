-- Phase 2 security review fixes (low severity; see docs/ROADMAP.md deviations).
-- 1. get_question_for_edit audits key reads of other people's questions only (owners opening their own add noise).
-- 2. search_questions parses the `archived` filter safely (a bad value raised a raw 22P02).
-- 3. Import with "create missing topics": over-long names are a row error (not a failed commit), and a name that
--    matches an archived topic is refused instead of attaching new questions to it.

create or replace function public.get_question_for_edit(p_question_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  v_q public.questions;
  v_v public.question_versions;
  v_k private.question_keys;
begin
  select * into v_q from public.questions where id = p_question_id;
  if not found then perform private.fail('NOT_FOUND'); end if;
  select * into v_v from public.question_versions where id = v_q.current_version_id;
  select * into v_k from private.question_keys where version_id = v_v.id;
  -- Audit reads of other people's keys; an owner opening their own question is not worth a row.
  if v_q.owner_id <> v_me then
    perform private.audit(v_me, 'QUESTION_KEY_VIEWED', 'questions', v_q.id, jsonb_build_object('version_no', v_v.version_no));
  end if;
  return jsonb_build_object(
    'question_id', v_q.id, 'number', v_q.number, 'owner_id', v_q.owner_id,
    'can_edit', v_q.owner_id = v_me or private.is_admin(), 'archived', v_q.archived_at is not null,
    'version_no', v_v.version_no, 'in_use', private.version_in_use(v_v.id),
    'payload', jsonb_build_object(
      'type', v_q.type, 'subject_id', v_q.subject_id, 'topic_id', v_q.topic_id, 'difficulty', v_q.difficulty,
      'tags', to_jsonb(v_q.tags), 'source', v_q.source,
      'category_ids', coalesce((select jsonb_agg(category_id) from public.question_categories where question_id = v_q.id), '[]'::jsonb),
      'stem', v_v.stem, 'stem_ta', v_v.stem_ta, 'explanation', v_v.explanation, 'explanation_ta', v_v.explanation_ta,
      'media', to_jsonb(v_v.media), 'fixed_option_order', v_v.fixed_option_order,
      'options', coalesce((select jsonb_agg(jsonb_build_object('text', o ->> 'text', 'text_ta', o ->> 'text_ta',
                                    'correct', (o ->> 'id') = any (coalesce(v_k.correct_option_ids, '{}'))) order by ord)
                             from jsonb_array_elements(v_v.options) with ordinality as x(o, ord)), '[]'::jsonb),
      'numeric_min', v_k.numeric_min, 'numeric_max', v_k.numeric_max),
    'server_now', now());
end $$;

create or replace function public.search_questions(p_filters jsonb default '{}'::jsonb, p_page int default 1) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  f jsonb := coalesce(p_filters, '{}'::jsonb);
  v_q text := nullif(btrim(left(f ->> 'q', 200)), '');
  v_like text;
  v_page int := greatest(1, least(coalesce(p_page, 1), 10000));
  v_owner uuid;
  v_total int;
  v_rows jsonb;
begin
  begin
    v_owner := case when f ->> 'owner' = 'me' then v_me else nullif(f ->> 'owner', '')::uuid end;
  exception when invalid_text_representation then v_owner := null;
  end;

  -- Search text is literal: escape LIKE wildcards so "50%" finds "50%".
  v_like := '%' || replace(replace(replace(coalesce(v_q, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';

  with matched as (
    select q.*, v.stem, v.stem_ta, v.version_no, v.options, v.explanation, v.explanation_ta
      from public.questions q
      join public.question_versions v on v.id = q.current_version_id
     where (q.archived_at is not null) = (coalesce(f ->> 'archived', '') = 'true')
       and (v_q is null or v.stem ilike v_like or v.stem_ta ilike v_like
            or ('Q-' || q.number::text) = upper(v_q) or q.number::text = v_q)
       and (f ->> 'subject_id' is null or q.subject_id::text = f ->> 'subject_id')
       and (f ->> 'topic_id' is null or q.topic_id::text = f ->> 'topic_id')
       and (f ->> 'type' is null or q.type::text = f ->> 'type')
       and (f ->> 'difficulty' is null or q.difficulty::text = f ->> 'difficulty')
       and (f ->> 'tag' is null or (f ->> 'tag') = any (q.tags))
       and (v_owner is null or q.owner_id = v_owner)
       and (f ->> 'category_id' is null or exists (
             select 1 from public.question_categories qc where qc.question_id = q.id and qc.category_id::text = f ->> 'category_id'))
  ), counted as (select count(*)::int n from matched)
  select (select n from counted),
         coalesce(jsonb_agg(row_to_json(r) order by r.number desc), '[]'::jsonb)
    into v_total, v_rows
    from (
      select m.id, m.number, m.type, m.difficulty, m.tags, m.version_no, m.archived_at is not null as archived,
             left(m.stem, 240) as stem, left(m.stem_ta, 240) as stem_ta,
             s.name::text as subject, t.name::text as topic, p.full_name as owner_name,
             m.owner_id = v_me as mine, (m.owner_id = v_me or private.is_admin()) as can_edit,
             case
               when m.stem_ta is null and not exists (select 1 from jsonb_array_elements(m.options) o where o ->> 'text_ta' is not null)
                    and m.explanation_ta is null then 'none'
               when m.stem_ta is not null
                    and not exists (select 1 from jsonb_array_elements(m.options) o where o ->> 'text_ta' is null)
                    and (m.explanation is null or m.explanation_ta is not null) then 'full'
               else 'partial'
             end as tamil,
             0 as times_used, null::timestamptz as last_used_at
        from matched m
        join public.subjects s on s.id = m.subject_id
        left join public.topics t on t.id = m.topic_id
        join public.people p on p.id = m.owner_id
       order by m.number desc
       offset (v_page - 1) * 50 limit 50
    ) r;

  return jsonb_build_object('total', coalesce(v_total, 0), 'page', v_page, 'page_size', 50, 'rows', v_rows, 'server_now', now());
end $$;

create or replace function private.import_row_payload(r jsonb, p_create_topics boolean, out payload jsonb, out errors text[], out new_topic text)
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
      if not p_create_topics
         or exists (select 1 from public.topics where subject_id = v_subject.id and lower(name::text) = lower(v_topic_name)) then
        -- Unknown, or archived: an archived topic is never revived by an import.
        errors := errors || ('UNKNOWN_TOPIC:' || v_topic_name);
      elsif length(v_topic_name) > 80 then
        errors := errors || 'TOPIC_NAME_TOO_LONG'::text;
      else
        new_topic := v_topic_name;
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

create or replace function public.import_questions(p_rows jsonb, p_dry_run boolean default true, p_options jsonb default '{}'::jsonb)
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
      -- Several rows may name the same new topic: create it once, then reuse it.
      select id into v_topic_id from public.topics
       where subject_id = (v_item ->> 'subject_id')::uuid and lower(name::text) = lower(v_item ->> 'new_topic') and archived_at is null;
      if v_topic_id is null then
        insert into public.topics (subject_id, name) values ((v_item ->> 'subject_id')::uuid, v_item ->> 'new_topic')
        returning id into v_topic_id;
      end if;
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
