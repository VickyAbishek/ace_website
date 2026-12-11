-- Phase 2: question RPCs (PLAN §7 staff RPCs, §8.3; TEST-PLAN QB).
--
-- Payload (editor and import share it):
-- { "type": "single|multiple|numeric", "subject_id", "topic_id"?, "difficulty"? 1-5, "tags"? [..], "source"?,
--   "category_ids"? [..], "stem", "stem_ta"?, "explanation"?, "explanation_ta"?, "media"? ["<uuid>.png"],
--   "fixed_option_order"? bool,
--   "options"? [{ "text", "text_ta"?, "correct": bool }]   -- single/multiple: 2-6
--   "numeric_min"?, "numeric_max"? }                         -- numeric
-- Option ids are generated here (random, opaque), never by the client.

create function private.require_staff() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_id uuid := private.require_active();
begin
  if not private.is_staff() then perform private.fail('FORBIDDEN'); end if;
  return v_id;
end $$;

-- 8 random base62 characters: an option id says nothing about its position.
create function private.random_option_id() returns text
language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', (get_byte(b, i) % 62) + 1, 1), '')
    from (select extensions.gen_random_bytes(8) b) r, generate_series(0, 7) i;
$$;

-- Same stem and options, ignoring case, spacing and option order → same hash (IMP-05 duplicate detection).
create function private.question_hash(p_stem text, p_options jsonb) returns text
language sql immutable set search_path = '' as $$
  select md5(
    lower(regexp_replace(btrim(coalesce(p_stem, '')), '\s+', ' ', 'g')) || '|' ||
    coalesce((select string_agg(lower(regexp_replace(btrim(o ->> 'text'), '\s+', ' ', 'g')), '|' order by 1)
                from jsonb_array_elements(coalesce(p_options, '[]'::jsonb)) o), ''));
$$;

create function private.clean_text(p jsonb, p_key text, p_max int) returns text
language plpgsql immutable set search_path = '' as $$
declare v text := nullif(btrim(coalesce(p ->> p_key, '')), '');
begin
  if v is not null and length(v) > p_max then perform private.fail('TEXT_TOO_LONG', p_key); end if;
  return v;
end $$;

-- A number from JSON: a number, or a string with a dot. "0,5" gets its own error (IMP-02).
create function private.parse_number(p jsonb) returns numeric
language plpgsql immutable set search_path = '' as $$
declare v text;
begin
  if p is null or jsonb_typeof(p) = 'null' then return null; end if;
  if jsonb_typeof(p) = 'number' then return (p #>> '{}')::numeric; end if;
  v := btrim(p #>> '{}');
  if v = '' then return null; end if;
  if v ~ '^-?\d+,\d+$' then perform private.fail('NUMERIC_USE_DOT', v); end if;
  if v !~ '^-?\d+(\.\d+)?$' then perform private.fail('NUMERIC_INVALID', v); end if;
  return v::numeric;
end $$;

-- Validate a payload and return it normalised, or raise the first problem as a coded error.
create function private.normalise_question(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_type text := p ->> 'type';
  v_subject uuid;
  v_topic uuid;
  v_difficulty int;
  v_tags text[];
  v_categories uuid[];
  v_media text[];
  v_options jsonb := '[]'::jsonb;
  v_opt jsonb;
  v_correct int := 0;
  v_min numeric;
  v_max numeric;
  v_stem text;
begin
  if p is null or jsonb_typeof(p) <> 'object' then perform private.fail('INVALID_INPUT'); end if;
  if v_type is null or v_type not in ('single', 'multiple', 'numeric') then perform private.fail('INVALID_TYPE'); end if;

  v_stem := private.clean_text(p, 'stem', 10000);
  if v_stem is null then perform private.fail('STEM_REQUIRED'); end if;

  begin
    v_subject := (p ->> 'subject_id')::uuid;
    v_topic := nullif(p ->> 'topic_id', '')::uuid;
  exception when invalid_text_representation then
    perform private.fail('UNKNOWN_SUBJECT');
  end;
  if v_subject is null or not exists (select 1 from public.subjects s where s.id = v_subject and s.archived_at is null) then
    perform private.fail('UNKNOWN_SUBJECT');
  end if;
  if v_topic is not null and not exists (
    select 1 from public.topics t where t.id = v_topic and t.subject_id = v_subject and t.archived_at is null) then
    perform private.fail('UNKNOWN_TOPIC');
  end if;

  if p ? 'difficulty' and jsonb_typeof(p -> 'difficulty') <> 'null' then
    v_difficulty := private.parse_number(p -> 'difficulty')::int;
    if v_difficulty not between 1 and 5 then perform private.fail('INVALID_DIFFICULTY'); end if;
  end if;

  v_tags := case when jsonb_typeof(p -> 'tags') = 'array'
    then array(select distinct btrim(t) from jsonb_array_elements_text(p -> 'tags') t where btrim(t) <> '')
    else '{}' end;
  if cardinality(v_tags) > 20 or exists (select 1 from unnest(v_tags) t where length(t) > 40) then
    perform private.fail('INVALID_TAGS');
  end if;

  begin
    v_categories := case when jsonb_typeof(p -> 'category_ids') = 'array'
      then array(select distinct c::uuid from jsonb_array_elements_text(p -> 'category_ids') c) else '{}' end;
  exception when invalid_text_representation then
    perform private.fail('UNKNOWN_CATEGORY');
  end;
  if exists (select 1 from unnest(v_categories) c
              where not exists (select 1 from public.exam_categories e where e.id = c and e.archived_at is null)) then
    perform private.fail('UNKNOWN_CATEGORY');
  end if;

  v_media := case when jsonb_typeof(p -> 'media') = 'array'
    then array(select distinct m from jsonb_array_elements_text(p -> 'media') m) else '{}' end;
  if cardinality(v_media) > 10
     or exists (select 1 from unnest(v_media) m where m !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp|gif)$') then
    perform private.fail('INVALID_MEDIA');
  end if;

  if v_type = 'numeric' then
    if jsonb_typeof(p -> 'options') = 'array' and jsonb_array_length(p -> 'options') > 0 then
      perform private.fail('NUMERIC_HAS_OPTIONS');
    end if;
    v_min := private.parse_number(p -> 'numeric_min');
    v_max := private.parse_number(p -> 'numeric_max');
    if v_min is null and v_max is null then perform private.fail('KEY_NUMERIC_RANGE'); end if;
    v_min := coalesce(v_min, v_max);
    v_max := coalesce(v_max, v_min);
    if v_min > v_max then perform private.fail('KEY_NUMERIC_RANGE'); end if;
  else
    if jsonb_typeof(p -> 'options') <> 'array' or jsonb_array_length(p -> 'options') not between 2 and 6 then
      perform private.fail('OPTIONS_COUNT');
    end if;
    for v_opt in select value from jsonb_array_elements(p -> 'options') loop
      if jsonb_typeof(v_opt) <> 'object' or private.clean_text(v_opt, 'text', 2000) is null then
        perform private.fail('OPTION_TEXT_REQUIRED');
      end if;
      if coalesce((v_opt ->> 'correct')::boolean, false) then v_correct := v_correct + 1; end if;
      v_options := v_options || jsonb_build_array(jsonb_build_object(
        'text', private.clean_text(v_opt, 'text', 2000),
        'text_ta', private.clean_text(v_opt, 'text_ta', 2000),
        'correct', coalesce((v_opt ->> 'correct')::boolean, false)));
    end loop;
    if v_type = 'single' and v_correct <> 1 then perform private.fail('KEY_SINGLE_NEEDS_ONE'); end if;
    if v_type = 'multiple' and v_correct < 1 then perform private.fail('KEY_MULTIPLE_NEEDS_ONE'); end if;
  end if;

  return jsonb_build_object(
    'type', v_type, 'subject_id', v_subject, 'topic_id', v_topic, 'difficulty', v_difficulty,
    'tags', to_jsonb(v_tags), 'source', private.clean_text(p, 'source', 200), 'category_ids', to_jsonb(v_categories),
    'stem', v_stem, 'stem_ta', private.clean_text(p, 'stem_ta', 10000),
    'explanation', private.clean_text(p, 'explanation', 10000), 'explanation_ta', private.clean_text(p, 'explanation_ta', 10000),
    'media', to_jsonb(v_media), 'fixed_option_order', coalesce((p ->> 'fixed_option_order')::boolean, false),
    'options', v_options, 'numeric_min', v_min, 'numeric_max', v_max);
exception
  when invalid_text_representation then perform private.fail('INVALID_INPUT');
  when numeric_value_out_of_range then perform private.fail('NUMERIC_INVALID');
end $$;

-- Write the version content (insert, or replace an unused draft) and its key. Returns the version id.
create function private.write_version(p_question_id uuid, p_version_no int, n jsonb, p_actor uuid, p_replace uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_version uuid := coalesce(p_replace, gen_random_uuid());
  v_options jsonb := '[]'::jsonb;
  v_correct text[] := '{}';
  v_opt jsonb;
  v_id text;
begin
  for v_opt in select value from jsonb_array_elements(n -> 'options') loop
    v_id := private.random_option_id();
    v_options := v_options || jsonb_build_array(jsonb_build_object('id', v_id, 'text', v_opt ->> 'text', 'text_ta', v_opt ->> 'text_ta'));
    if (v_opt ->> 'correct')::boolean then v_correct := v_correct || v_id; end if;
  end loop;

  if p_replace is null then
    insert into public.question_versions (id, question_id, version_no, stem, stem_ta, options, explanation, explanation_ta,
                                          media, fixed_option_order, created_by)
    values (v_version, p_question_id, p_version_no, n ->> 'stem', n ->> 'stem_ta', v_options, n ->> 'explanation',
            n ->> 'explanation_ta', array(select jsonb_array_elements_text(n -> 'media')),
            (n ->> 'fixed_option_order')::boolean, p_actor);
  else
    perform set_config('ace.replace_draft_version', p_replace::text, true);
    update public.question_versions
       set stem = n ->> 'stem', stem_ta = n ->> 'stem_ta', options = v_options, explanation = n ->> 'explanation',
           explanation_ta = n ->> 'explanation_ta', media = array(select jsonb_array_elements_text(n -> 'media')),
           fixed_option_order = (n ->> 'fixed_option_order')::boolean, created_by = p_actor, created_at = now()
     where id = p_replace;
    perform set_config('ace.replace_draft_version', '', true);
    delete from private.question_keys where version_id = p_replace;
  end if;

  insert into private.question_keys (version_id, correct_option_ids, numeric_min, numeric_max)
  values (v_version,
          case when n ->> 'type' = 'numeric' then null else v_correct end,
          (n ->> 'numeric_min')::numeric, (n ->> 'numeric_max')::numeric);
  return v_version;
end $$;

create function private.set_question_categories(p_question_id uuid, p_category_ids jsonb) returns void
language sql security definer set search_path = '' as $$
  delete from public.question_categories where question_id = p_question_id;
  insert into public.question_categories (question_id, category_id)
  select p_question_id, c::uuid from jsonb_array_elements_text(coalesce(p_category_ids, '[]'::jsonb)) c;
$$;

-- Create a question owned by p_actor from a normalised payload. Shared by create, duplicate, import and the seed.
create function private.insert_question(n jsonb, p_actor uuid) returns public.questions
language plpgsql security definer set search_path = '' as $$
declare
  v_q public.questions;
  v_version uuid;
begin
  insert into public.questions (type, subject_id, topic_id, difficulty, tags, source, owner_id, content_hash)
  values ((n ->> 'type')::public.question_type, (n ->> 'subject_id')::uuid, (n ->> 'topic_id')::uuid,
          (n ->> 'difficulty')::smallint, array(select jsonb_array_elements_text(n -> 'tags')), n ->> 'source',
          p_actor, private.question_hash(n ->> 'stem', n -> 'options'))
  returning * into v_q;
  v_version := private.write_version(v_q.id, 1, n, p_actor);
  update public.questions set current_version_id = v_version where id = v_q.id returning * into v_q;
  perform private.set_question_categories(v_q.id, n -> 'category_ids');
  return v_q;
end $$;

-- ---------------------------------------------------------------- public RPCs
create function public.create_question(p_payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  v_q public.questions := private.insert_question(private.normalise_question(p_payload), v_me);
begin
  perform private.audit(v_me, 'QUESTION_CREATED', 'questions', v_q.id, jsonb_build_object('number', v_q.number));
  return jsonb_build_object('question_id', v_q.id, 'number', v_q.number, 'version_no', 1, 'server_now', now());
end $$;

create function private.lock_editable_question(p_question_id uuid, p_me uuid) returns public.questions
language plpgsql security definer set search_path = '' as $$
declare v public.questions;
begin
  select * into v from public.questions where id = p_question_id for update;
  if not found then perform private.fail('NOT_FOUND'); end if;
  if v.owner_id <> p_me and not private.is_admin() then perform private.fail('FORBIDDEN', 'not the owner'); end if;
  return v;
end $$;

-- Save edits. If the current version is used by any test, write version n+1 (the test keeps version n, QB-04);
-- otherwise replace the draft in place (QB-05). Type changes are allowed only in a draft.
create function public.update_question(p_question_id uuid, p_payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  v_q public.questions := private.lock_editable_question(p_question_id, v_me);
  n jsonb := private.normalise_question(p_payload);
  v_current public.question_versions;
  v_used boolean;
  v_version uuid;
  v_no int;
begin
  if v_q.archived_at is not null then perform private.fail('INVALID_STATE', 'archived'); end if;
  select * into v_current from public.question_versions where id = v_q.current_version_id;
  v_used := private.version_in_use(v_current.id);
  if v_used and n ->> 'type' <> v_q.type::text then perform private.fail('TYPE_LOCKED'); end if;

  if v_used then
    v_no := v_current.version_no + 1;
    v_version := private.write_version(v_q.id, v_no, n, v_me);
  else
    v_no := v_current.version_no;
    v_version := private.write_version(v_q.id, v_no, n, v_me, v_current.id);
  end if;

  update public.questions
     set type = (n ->> 'type')::public.question_type, subject_id = (n ->> 'subject_id')::uuid, topic_id = (n ->> 'topic_id')::uuid,
         difficulty = (n ->> 'difficulty')::smallint, tags = array(select jsonb_array_elements_text(n -> 'tags')),
         source = n ->> 'source', current_version_id = v_version, content_hash = private.question_hash(n ->> 'stem', n -> 'options')
   where id = v_q.id;
  perform private.set_question_categories(v_q.id, n -> 'category_ids');
  perform private.audit(v_me, 'QUESTION_EDITED', 'questions', v_q.id,
    jsonb_build_object('number', v_q.number, 'version_no', v_no, 'new_version', v_used));
  return jsonb_build_object('question_id', v_q.id, 'version_no', v_no, 'new_version', v_used, 'server_now', now());
end $$;

-- The full question with its key, for the editor. Every call is audited (PLAN §6.14: staff accounts are the weak point).
create function public.get_question_for_edit(p_question_id uuid) returns jsonb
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
  perform private.audit(v_me, 'QUESTION_KEY_VIEWED', 'questions', v_q.id, jsonb_build_object('version_no', v_v.version_no));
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

-- A copy owned by the caller (how a teacher "edits" someone else's question, QB-06).
create function public.duplicate_question(p_question_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  v_source jsonb;
  v_q public.questions;
begin
  if not exists (select 1 from public.questions where id = p_question_id) then perform private.fail('NOT_FOUND'); end if;
  v_source := public.get_question_for_edit(p_question_id) -> 'payload';
  -- Archived categories or syllabus items are dropped from the copy rather than blocking it.
  v_source := v_source || jsonb_build_object('category_ids', coalesce((
    select jsonb_agg(c) from jsonb_array_elements_text(v_source -> 'category_ids') c
     where exists (select 1 from public.exam_categories e where e.id = c::uuid and e.archived_at is null)), '[]'::jsonb));
  v_q := private.insert_question(private.normalise_question(v_source), v_me);
  perform private.audit(v_me, 'QUESTION_DUPLICATED', 'questions', v_q.id,
    jsonb_build_object('number', v_q.number, 'from', p_question_id));
  return jsonb_build_object('question_id', v_q.id, 'number', v_q.number, 'server_now', now());
end $$;

-- Archive in place of delete (QB-08): hidden from the bank, kept in every test that uses it.
create function public.set_question_archived(p_question_id uuid, p_archived boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.require_staff();
  v_q public.questions := private.lock_editable_question(p_question_id, v_me);
begin
  if p_archived is null then perform private.fail('INVALID_INPUT'); end if;
  if (v_q.archived_at is not null) = p_archived then
    return jsonb_build_object('ok', true, 'changed', false, 'server_now', now());
  end if;
  update public.questions set archived_at = case when p_archived then now() end where id = v_q.id;
  perform private.audit(v_me, case when p_archived then 'QUESTION_ARCHIVED' else 'QUESTION_RESTORED' end,
    'questions', v_q.id, jsonb_build_object('number', v_q.number));
  return jsonb_build_object('ok', true, 'changed', true, 'server_now', now());
end $$;

-- Bank list (PLAN §8.3, QB-13): filters combine with AND, search matches English or Tamil stems, 50 per page.
-- p_filters: { q, category_id, subject_id, topic_id, type, difficulty, tag, owner ('me'|uuid), archived bool }
-- Returns no keys. Times used and last used come from test_items once Phase 3 adds it.
create function public.search_questions(p_filters jsonb default '{}'::jsonb, p_page int default 1) returns jsonb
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
     where (q.archived_at is not null) = coalesce((f ->> 'archived')::boolean, false)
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

grant execute on function
  public.create_question(jsonb), public.update_question(uuid, jsonb), public.get_question_for_edit(uuid),
  public.duplicate_question(uuid), public.set_question_archived(uuid, boolean), public.search_questions(jsonb, int)
to authenticated;
