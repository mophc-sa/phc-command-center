-- AI tender-file reader (2026-12-18). Design: docs/superpowers/specs/2026-12-18-tender-file-reader-design.md
--
-- The reader PROPOSES; a pricer applies (DECISIONS 2026-12-16). Nothing here writes boq_lines or a
-- price except tender_proposals_apply, which calls the existing pricing_boq_import and
-- pricing_boq_line_update as the pricer who clicked. No column below holds a money amount.
--
--   tender_reader_settings   mode off | shadow | live (default off); the GM changes it
--   tender_read_runs         one reading of a pricing file's package; idempotent on (file, input_hash)
--   tender_read_chunks       the text the pricer's browser staged, with its provenance; model chunks
--                            are read through ai-orchestrator (agent tender_reader, usage kind tender_read)
--   boq_line_proposals       what the reader proposes, each with its quote; pending until a pricer decides
--
-- Internal only: pricers read them (RLS), nobody writes them directly, no supplier role reaches them
-- (restrictive audit_session_boundary on each table; every function below refuses a supplier with 42501;
-- supplier_isolation_sweep asserts it).

-- ---- 0. The AI quota: its own daily bucket, so a big tender cannot starve the other agents ----------
INSERT INTO public.ai_usage_limits VALUES ('tender_read', 300, 600) ON CONFLICT (kind) DO NOTHING;

-- ---- 1. The alphanumeric key (mirrors normKey in _shared/tender-read.ts; vectors asserted on both sides) ----
CREATE OR REPLACE FUNCTION public.tender_norm_key(_t text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = public AS $$
  SELECT regexp_replace(
           lower(regexp_replace(
             translate(coalesce(_t, ''),
                       U&'\0660\0661\0662\0663\0664\0665\0666\0667\0668\0669\06F0\06F1\06F2\06F3\06F4\06F5\06F6\06F7\06F8\06F9',
                       '01234567890123456789'),
             '[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff\u0640]', '', 'g')),
           '[^a-z0-9\u0621-\u064a]', '', 'g')
$$;
REVOKE ALL ON FUNCTION public.tender_norm_key(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tender_norm_key(text) TO service_role;

-- A quote is in a text when its key (5+ characters) is inside the text's key.
CREATE OR REPLACE FUNCTION public._tender_in_text(_quote text, _text_key text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT char_length(public.tender_norm_key(_quote)) >= 5 AND strpos(_text_key, public.tender_norm_key(_quote)) > 0
$$;
REVOKE ALL ON FUNCTION public._tender_in_text(text, text) FROM PUBLIC, anon, authenticated;

-- ---- 2. Tables --------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tender_reader_settings (
  id         boolean PRIMARY KEY DEFAULT true CHECK (id),
  mode       text NOT NULL DEFAULT 'off' CHECK (mode IN ('off', 'shadow', 'live')),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.tender_reader_settings (id, mode) VALUES (true, 'off') ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.tender_read_runs (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pricing_file_id uuid NOT NULL REFERENCES public.pricing_files(id) ON DELETE CASCADE,
  input_hash      text NOT NULL,
  prompt_version  text NOT NULL CHECK (char_length(prompt_version) <= 60),
  mode            text NOT NULL CHECK (mode IN ('shadow', 'live')),
  status          text NOT NULL DEFAULT 'reading' CHECK (status IN ('reading', 'ready', 'failed', 'superseded')),
  files           jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(files) = 'array' AND pg_column_size(files) <= 200000),
  stats           jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(stats) = 'object'),
  created_by      uuid NOT NULL REFERENCES auth.users(id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  finished_at     timestamptz,
  UNIQUE (pricing_file_id, input_hash)
);

CREATE TABLE IF NOT EXISTS public.tender_read_chunks (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id      uuid NOT NULL REFERENCES public.tender_read_runs(id) ON DELETE CASCADE,
  seq         integer NOT NULL CHECK (seq >= 0),
  document_id uuid NOT NULL REFERENCES public.documents(id),
  locator     text NOT NULL CHECK (char_length(locator) BETWEEN 1 AND 80),
  text        text NOT NULL CHECK (char_length(text) BETWEEN 1 AND 9000),
  text_hash   text NOT NULL,
  -- A clean BOQ sheet is read by code: its lines are staged here and no model is called for it.
  det_lines   jsonb CHECK (det_lines IS NULL OR (jsonb_typeof(det_lines) = 'array' AND jsonb_array_length(det_lines) <= 2000)),
  status      text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'read', 'failed', 'skipped')),
  output_id   uuid REFERENCES public.ai_agent_outputs(id) ON DELETE SET NULL,
  error_code  text CHECK (error_code IS NULL OR error_code ~ '^AI_[A-Z_]{3,60}$'),
  attempts    integer NOT NULL DEFAULT 0,
  UNIQUE (run_id, seq)
);
CREATE INDEX IF NOT EXISTS tender_read_chunks_run_idx ON public.tender_read_chunks (run_id, status);

CREATE TABLE IF NOT EXISTS public.boq_line_proposals (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id              uuid NOT NULL REFERENCES public.tender_read_runs(id) ON DELETE CASCADE,
  chunk_id            uuid NOT NULL REFERENCES public.tender_read_chunks(id) ON DELETE CASCADE,
  pricing_file_id     uuid NOT NULL REFERENCES public.pricing_files(id) ON DELETE CASCADE,
  kind                text NOT NULL DEFAULT 'new_line' CHECK (kind IN ('new_line', 'update_line')),
  target_line_id      uuid REFERENCES public.boq_lines(id) ON DELETE SET NULL,
  origin              text NOT NULL CHECK (origin IN ('sheet', 'model')),
  fields              jsonb NOT NULL CHECK (jsonb_typeof(fields) = 'object' AND pg_column_size(fields) <= 8000),
  evidence            jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(evidence) = 'object' AND pg_column_size(evidence) <= 8000),
  confidence          numeric(3,2) NOT NULL CHECK (confidence BETWEEN 0 AND 1),
  flags               text[] NOT NULL DEFAULT '{}',
  drawing_status      text NOT NULL DEFAULT 'not_stated' CHECK (drawing_status IN ('found', 'missing', 'not_stated')),
  drawing_document_id uuid REFERENCES public.documents(id) ON DELETE SET NULL,
  status              text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'edited', 'rejected', 'stale')),
  applied_values      jsonb,
  decided_by          uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  decided_at          timestamptz,
  dedupe_key          text NOT NULL,
  created_at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (run_id, dedupe_key)
);
CREATE INDEX IF NOT EXISTS boq_line_proposals_file_idx ON public.boq_line_proposals (pricing_file_id, status);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['tender_reader_settings', 'tender_read_runs', 'tender_read_chunks', 'boq_line_proposals'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', t);
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('DROP POLICY IF EXISTS tender_pricer_read ON public.%I', t);
    EXECUTE format($p$CREATE POLICY tender_pricer_read ON public.%I FOR SELECT TO authenticated
      USING (public.has_app_access(auth.uid())
             AND (public.is_pricer(auth.uid()) OR coalesce(public.can_approve_final_price(auth.uid()), false)))$p$, t);
    -- The session boundary every public table carries (supplier_isolation_sweep).
    EXECUTE format('DROP POLICY IF EXISTS audit_session_boundary ON public.%I', t);
    EXECUTE format($p$CREATE POLICY audit_session_boundary ON public.%I AS RESTRICTIVE FOR ALL TO authenticated
      USING ((SELECT public.has_app_access(auth.uid()))) WITH CHECK ((SELECT public.has_app_access(auth.uid())))$p$, t);
  END LOOP;
END $$;

-- ---- 3. The mode switch (GM only) ----------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.tender_reader_set_mode(_mode text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); old text;
BEGIN
  IF NOT public.has_app_access(u) OR NOT coalesce(public.can_approve_final_price(u), false) THEN
    RAISE EXCEPTION 'Only the GM switches the tender reader. | تفعيل قارئ المناقصات للمدير العام وحده.' USING ERRCODE = '42501';
  END IF;
  IF _mode IS NULL OR _mode NOT IN ('off', 'shadow', 'live') THEN
    RAISE EXCEPTION 'The mode is off, shadow or live. | الوضع: إيقاف أو ظل أو فعلي.' USING ERRCODE = '23514';
  END IF;
  SELECT mode INTO old FROM public.tender_reader_settings WHERE id;
  UPDATE public.tender_reader_settings SET mode = _mode, updated_by = u, updated_at = now() WHERE id;
  INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after_value)
  VALUES (u, 'user', 'tender_read.set_mode', 'tender_reader_settings', NULL, jsonb_build_object('from', old, 'to', _mode));
  RETURN _mode;
END $$;
REVOKE ALL ON FUNCTION public.tender_reader_set_mode(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tender_reader_set_mode(text) TO authenticated;

-- ---- 4. Who may run the model on a chunk (called by ai-orchestrator with the service key) ----------
CREATE OR REPLACE FUNCTION public.tender_read_chunk_access(_user_id uuid, _chunk_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.tender_read_chunks c
      JOIN public.tender_read_runs r ON r.id = c.run_id
     WHERE c.id = _chunk_id
       AND r.created_by = _user_id
       AND public.is_pricer(_user_id)
       AND (SELECT mode FROM public.tender_reader_settings WHERE id) <> 'off')
$$;
REVOKE ALL ON FUNCTION public.tender_read_chunk_access(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tender_read_chunk_access(uuid, uuid) TO service_role;

-- ---- 5. Start a reading: stage the files and chunks the browser extracted -----------------------------
-- _files: [{document_id, name, kind, status, reason?, rows?, pages?, note?, title_text?}]
-- _chunks: [{seq, document_id, locator, text, det_lines?}]
-- The same file set + prompt version gives the same input_hash, so the same run comes back (reused) and
-- only its still-pending chunks cost a model call. The server computes every key and hash itself.
CREATE OR REPLACE FUNCTION public.tender_read_start(_file_id uuid, _files jsonb, _chunks jsonb, _prompt_version text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  u uuid := auth.uid();
  f public.pricing_files;
  m text;
  h text;
  r public.tender_read_runs;
  manifest jsonb;
  model_n integer := 0;
  cap constant integer := 60;
  e jsonb;
  doc uuid;
  txt text;
  st text;
  reused boolean := false;
BEGIN
  IF NOT public.has_app_access(u) OR NOT public.is_pricer(u) THEN
    RAISE EXCEPTION 'Only estimation or finance read tender files. | قراءة ملفات المناقصة للتقدير أو المالية.' USING ERRCODE = '42501';
  END IF;
  SELECT mode INTO m FROM public.tender_reader_settings WHERE id;
  IF m = 'off' THEN
    RAISE EXCEPTION 'The tender reader is switched off. | قارئ المناقصات متوقف.' USING ERRCODE = 'P0001';
  END IF;
  IF _files IS NULL OR jsonb_typeof(_files) <> 'array' OR jsonb_array_length(_files) > 40
     OR _chunks IS NULL OR jsonb_typeof(_chunks) <> 'array' OR jsonb_array_length(_chunks) > 160
     OR coalesce(btrim(_prompt_version), '') = '' OR char_length(_prompt_version) > 60 THEN
    RAISE EXCEPTION 'The reading input is not valid (up to 40 files, 160 chunks). | مدخلات القراءة غير صالحة (حتى 40 ملفاً و160 مقطعاً).' USING ERRCODE = '23514';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('tender_read:' || _file_id::text, 0));
  SELECT * INTO f FROM public.pricing_files WHERE id = _file_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unknown pricing file. | ملف التسعير غير موجود.' USING ERRCODE = '23514';
  END IF;
  IF f.state NOT IN ('received', 'needs_info', 'package_review') THEN
    RAISE EXCEPTION 'Tender files are read while the package is being studied. | تُقرأ ملفات المناقصة أثناء دراسة الباكيج.' USING ERRCODE = 'P0001';
  END IF;

  -- Every file and chunk must be a live file of this deal's package.
  FOR e IN SELECT x FROM jsonb_array_elements(_files) x UNION ALL SELECT x FROM jsonb_array_elements(_chunks) x LOOP
    IF jsonb_typeof(e) <> 'object' OR coalesce(e->>'document_id', '') !~ '^[0-9a-f-]{36}$' THEN
      RAISE EXCEPTION 'A file entry is not valid. | عنصر ملف غير صالح.' USING ERRCODE = '23514';
    END IF;
    doc := (e->>'document_id')::uuid;
    IF NOT EXISTS (
      SELECT 1 FROM public.document_links dl JOIN public.documents d ON d.id = dl.document_id
       WHERE dl.document_id = doc AND dl.entity_type = 'opportunity' AND dl.entity_id = f.opportunity_id
         AND dl.unlinked_at IS NULL AND d.deleted_at IS NULL) THEN
      RAISE EXCEPTION 'A file is not in this deal''s package. | ملف ليس ضمن باكيج هذه الصفقة.' USING ERRCODE = '23514';
    END IF;
  END LOOP;
  FOR e IN SELECT x FROM jsonb_array_elements(_chunks) x LOOP
    txt := e->>'text';
    IF coalesce(btrim(txt), '') = '' OR char_length(txt) > 9000 OR coalesce(e->>'seq', '') !~ '^[0-9]{1,4}$'
       OR coalesce(btrim(e->>'locator'), '') = '' OR char_length(e->>'locator') > 80
       OR (e ? 'det_lines' AND jsonb_typeof(e->'det_lines') NOT IN ('array', 'null')) THEN
      RAISE EXCEPTION 'A chunk is not valid. | مقطع غير صالح.' USING ERRCODE = '23514';
    END IF;
  END LOOP;

  -- The manifest: only known keys, bounded; keys computed here from the name and the title block.
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'document_id', x->>'document_id',
           'name', left(coalesce(x->>'name', ''), 200),
           'kind', CASE WHEN x->>'kind' IN ('boq','specification','drawing_list','drawing','other','bim_model') THEN x->>'kind' ELSE 'other' END,
           'status', CASE WHEN x->>'status' IN ('ok','truncated','unreadable','failed','not_supported_yet','skipped') THEN x->>'status' ELSE 'failed' END,
           'reason', left(coalesce(x->>'reason', ''), 200),
           'rows', CASE WHEN coalesce(x->>'rows', '') ~ '^[0-9]{1,7}$' THEN (x->>'rows')::int END,
           'pages', CASE WHEN coalesce(x->>'pages', '') ~ '^[0-9]{1,5}$' THEN (x->>'pages')::int END,
           'note', left(coalesce(x->>'note', ''), 300),
           'name_key', public.tender_norm_key(x->>'name'),
           'title_key', public.tender_norm_key(left(coalesce(x->>'title_text', ''), 2000))
         ) ORDER BY ord), '[]'::jsonb)
    INTO manifest
    FROM jsonb_array_elements(_files) WITH ORDINALITY t(x, ord);

  SELECT md5(_prompt_version || '|' ||
           coalesce((SELECT string_agg(x->>'document_id' || ':' || (CASE WHEN x->>'kind' IN ('boq','specification','drawing_list','drawing','other','bim_model') THEN x->>'kind' ELSE 'other' END),
                                       ',' ORDER BY x->>'document_id') FROM jsonb_array_elements(_files) x), '') || '|' ||
           coalesce((SELECT string_agg((x->>'seq') || ':' || (x->>'document_id') || ':' || md5(x->>'text') || ':' || md5(coalesce((x->'det_lines')::text, '')),
                                       ',' ORDER BY (x->>'seq')::int) FROM jsonb_array_elements(_chunks) x), ''))
    INTO h;

  SELECT * INTO r FROM public.tender_read_runs WHERE pricing_file_id = _file_id AND input_hash = h;
  IF FOUND THEN
    reused := true;
  ELSE
    INSERT INTO public.tender_read_runs (pricing_file_id, input_hash, prompt_version, mode, files, created_by)
    VALUES (_file_id, h, _prompt_version, m, manifest, u) RETURNING * INTO r;
    FOR e IN SELECT x FROM jsonb_array_elements(_chunks) x ORDER BY (x->>'seq')::int LOOP
      IF jsonb_typeof(e->'det_lines') = 'array' THEN
        st := 'read';
      ELSE
        model_n := model_n + 1;
        st := CASE WHEN model_n <= cap THEN 'pending' ELSE 'skipped' END;
      END IF;
      INSERT INTO public.tender_read_chunks (run_id, seq, document_id, locator, text, text_hash, det_lines, status)
      VALUES (r.id, (e->>'seq')::int, (e->>'document_id')::uuid, btrim(e->>'locator'), e->>'text', md5(e->>'text'),
              CASE WHEN jsonb_typeof(e->'det_lines') = 'array' THEN e->'det_lines' END, st);
    END LOOP;
    INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after_value)
    VALUES (u, 'user', 'tender_read.start', 'opportunity', f.opportunity_id,
            jsonb_build_object('file_id', f.id, 'run_id', r.id, 'files', jsonb_array_length(manifest),
                               'chunks', jsonb_array_length(_chunks), 'model_chunks', model_n, 'mode', m));
  END IF;

  RETURN jsonb_build_object('run_id', r.id, 'reused', reused, 'status', r.status, 'mode', r.mode,
    'chunks', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'seq', c.seq, 'status', c.status, 'locator', c.locator,
                                                            'document_id', c.document_id, 'model', c.det_lines IS NULL) ORDER BY c.seq), '[]'::jsonb)
                 FROM public.tender_read_chunks c WHERE c.run_id = r.id));
END $$;
REVOKE ALL ON FUNCTION public.tender_read_start(uuid, jsonb, jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tender_read_start(uuid, jsonb, jsonb, text) TO authenticated;

-- ---- 6. Record a chunk's outcome (the browser calls it after each orchestrator call) -------------------
CREATE OR REPLACE FUNCTION public.tender_read_chunk_result(_chunk_id uuid, _output_id uuid, _error_code text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); c public.tender_read_chunks;
BEGIN
  IF NOT public.has_app_access(u) OR NOT public.is_pricer(u) THEN
    RAISE EXCEPTION 'Only estimation or finance read tender files. | قراءة ملفات المناقصة للتقدير أو المالية.' USING ERRCODE = '42501';
  END IF;
  SELECT c2.* INTO c FROM public.tender_read_chunks c2 JOIN public.tender_read_runs r ON r.id = c2.run_id
   WHERE c2.id = _chunk_id AND r.created_by = u FOR UPDATE OF c2;
  IF NOT FOUND OR c.det_lines IS NOT NULL THEN
    RAISE EXCEPTION 'No such chunk of yours to read. | لا يوجد مقطع لك للقراءة.' USING ERRCODE = '23514';
  END IF;
  IF _output_id IS NOT NULL THEN
    -- The output must be this reader's, for this chunk, from this user: the browser cannot attach another.
    IF NOT EXISTS (SELECT 1 FROM public.ai_agent_outputs o WHERE o.id = _output_id AND o.agent_key = 'tender_reader'
                    AND o.entity_id = _chunk_id AND o.requested_by = u) THEN
      RAISE EXCEPTION 'That output does not belong to this chunk. | هذا المخرج ليس لهذا المقطع.' USING ERRCODE = '23514';
    END IF;
    UPDATE public.tender_read_chunks SET status = 'read', output_id = _output_id, error_code = NULL, attempts = attempts + 1 WHERE id = _chunk_id;
  ELSE
    IF _error_code IS NULL OR _error_code !~ '^AI_[A-Z_]{3,60}$' THEN
      RAISE EXCEPTION 'A failure needs its error code. | الفشل يحتاج رمز الخطأ.' USING ERRCODE = '23514';
    END IF;
    UPDATE public.tender_read_chunks SET status = 'failed', error_code = _error_code, attempts = attempts + 1 WHERE id = _chunk_id;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.tender_read_chunk_result(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tender_read_chunk_result(uuid, uuid, text) TO authenticated;

-- ---- 7. Read the chunks the cap left out (a second pass; it counts against the quota again) ---------
CREATE OR REPLACE FUNCTION public.tender_read_continue(_run_id uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); n integer;
BEGIN
  IF NOT public.has_app_access(u) OR NOT public.is_pricer(u) THEN
    RAISE EXCEPTION 'Only estimation or finance read tender files. | قراءة ملفات المناقصة للتقدير أو المالية.' USING ERRCODE = '42501';
  END IF;
  PERFORM 1 FROM public.tender_read_runs WHERE id = _run_id AND created_by = u FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No such reading of yours. | لا توجد قراءة لك بهذا الرقم.' USING ERRCODE = '23514';
  END IF;
  WITH nxt AS (SELECT id FROM public.tender_read_chunks WHERE run_id = _run_id AND status = 'skipped' ORDER BY seq LIMIT 60)
  UPDATE public.tender_read_chunks c SET status = 'pending' FROM nxt WHERE c.id = nxt.id;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n > 0 THEN UPDATE public.tender_read_runs SET status = 'reading', finished_at = NULL WHERE id = _run_id; END IF;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.tender_read_continue(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tender_read_continue(uuid) TO authenticated;

-- ---- 8. Finalise: stage the verified lines as proposals, then the SQL cross-checks ---------------------
-- Idempotent (ON CONFLICT (run_id, dedupe_key) DO NOTHING), callable at any time (partial reading shows
-- what exists), and the model's lines are checked once more here against the staged text.
CREATE OR REPLACE FUNCTION public.tender_read_finalize(_run_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  u uuid := auth.uid();
  r public.tender_read_runs;
  f public.pricing_files;
  c record;
  ln jsonb;
  ord bigint;
  ckey text;
  q text;
  qty numeric;
  sign text;
  unit_t text;
  flg text[];
  fld jsonb;
  ev jsonb;
  facts jsonb;
  conf numeric;
  dup text;
  dkey text;
  dstat text;
  ddoc uuid;
  ex record;
  patch jsonb;
  kind_t text;
  tgt uuid;
  listed text[];
  dropped integer := 0; nulled integer := 0; n_new integer := 0; n_upd integer := 0; no_change integer := 0; ins integer;
  pending_n integer; read_n integer; failed_n integer; skipped_n integer; props integer; dups integer;
  agg_dropped integer := 0;
BEGIN
  IF NOT public.has_app_access(u) OR NOT public.is_pricer(u) THEN
    RAISE EXCEPTION 'Only estimation or finance read tender files. | قراءة ملفات المناقصة للتقدير أو المالية.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO r FROM public.tender_read_runs WHERE id = _run_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No such reading. | لا توجد قراءة بهذا الرقم.' USING ERRCODE = '23514';
  END IF;
  SELECT * INTO f FROM public.pricing_files WHERE id = r.pricing_file_id;

  -- Drawing references the drawing lists name (information only: a listed drawing that is not attached is still missing).
  SELECT coalesce(array_agg(DISTINCT public.tender_norm_key(d->>'ref')), '{}') INTO listed
    FROM public.tender_read_chunks ch
    JOIN public.ai_agent_outputs o ON o.id = ch.output_id
    CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(o.structured_output->'drawings') = 'array' THEN o.structured_output->'drawings' ELSE '[]'::jsonb END) d
   WHERE ch.run_id = r.id AND ch.status = 'read' AND jsonb_typeof(d) = 'object';

  FOR c IN
    SELECT ch.id, ch.seq, ch.document_id, ch.locator, ch.text, ch.det_lines, o.structured_output AS out
      FROM public.tender_read_chunks ch
      LEFT JOIN public.ai_agent_outputs o ON o.id = ch.output_id
     WHERE ch.run_id = r.id AND ch.status = 'read' AND (ch.det_lines IS NOT NULL OR o.id IS NOT NULL)
     ORDER BY ch.seq
  LOOP
    ckey := public.tender_norm_key(c.text);
    IF c.det_lines IS NULL AND jsonb_typeof(c.out->'stats') = 'object' THEN
      agg_dropped := agg_dropped + CASE WHEN coalesce(c.out->'stats'->>'dropped_unverified', '') ~ '^[0-9]{1,6}$' THEN (c.out->'stats'->>'dropped_unverified')::int ELSE 0 END;
    END IF;
    FOR ln, ord IN
      SELECT e, t.ord FROM jsonb_array_elements(
        CASE WHEN c.det_lines IS NOT NULL THEN c.det_lines
             WHEN jsonb_typeof(c.out->'lines') = 'array' THEN c.out->'lines' ELSE '[]'::jsonb END) WITH ORDINALITY t(e, ord)
    LOOP
      IF jsonb_typeof(ln) <> 'object' THEN CONTINUE; END IF;
      q := left(btrim(coalesce(ln->>'quote', '')), 300);
      sign := nullif(left(btrim(coalesce(ln->>'sign_type', '')), 120), '');
      IF sign IS NULL OR NOT public._tender_in_text(q, ckey) THEN dropped := dropped + 1; CONTINUE; END IF;

      qty := CASE WHEN jsonb_typeof(ln->'quantity') = 'number' THEN round((ln->>'quantity')::numeric, 3) END;
      IF qty <= 0 OR qty >= 1000000 THEN qty := NULL; END IF;
      unit_t := nullif(left(btrim(coalesce(ln->>'unit', '')), 20), '');
      flg := '{}';
      IF qty IS NULL THEN flg := array_append(flg, 'no_quantity'); END IF;
      IF jsonb_typeof(ln->'flags') = 'array' AND ln->'flags' ? 'qty_unverified' AND NOT 'qty_unverified' = ANY (flg) THEN
        flg := array_append(flg, 'qty_unverified');
      END IF;

      fld := jsonb_strip_nulls(jsonb_build_object(
        'sign_type', sign,
        'description', nullif(left(btrim(coalesce(ln->>'description', '')), 500), ''),
        'quantity', qty,
        'unit', unit_t,
        'dimensions', nullif(left(btrim(coalesce(ln->>'dimensions', '')), 120), ''),
        'material', nullif(left(btrim(coalesce(ln->>'material', '')), 120), ''),
        'location', nullif(left(btrim(coalesce(ln->>'location', '')), 120), '')));
      facts := '{}';
      IF jsonb_typeof(ln->'finish') = 'object' AND public._tender_in_text(ln->'finish'->>'quote', ckey)
         AND nullif(btrim(coalesce(ln->'finish'->>'value', '')), '') IS NOT NULL THEN
        fld := fld || jsonb_build_object('finish', left(btrim(ln->'finish'->>'value'), 120));
        facts := facts || jsonb_build_object('finish', left(ln->'finish'->>'quote', 300));
      ELSIF jsonb_typeof(ln->'finish') = 'object' THEN nulled := nulled + 1;
      END IF;
      IF jsonb_typeof(ln->'has_screen') = 'object' AND public._tender_in_text(ln->'has_screen'->>'quote', ckey)
         AND ln->'has_screen'->'value' = 'true'::jsonb THEN
        fld := fld || jsonb_build_object('has_screen', true);
        facts := facts || jsonb_build_object('has_screen', left(ln->'has_screen'->>'quote', 300));
      ELSIF jsonb_typeof(ln->'has_screen') = 'object' THEN nulled := nulled + 1;
      END IF;
      IF jsonb_typeof(ln->'drawing_ref') = 'object' AND public._tender_in_text(ln->'drawing_ref'->>'quote', ckey)
         AND nullif(btrim(coalesce(ln->'drawing_ref'->>'value', '')), '') IS NOT NULL THEN
        fld := fld || jsonb_build_object('drawing_ref', left(btrim(ln->'drawing_ref'->>'value'), 80));
        facts := facts || jsonb_build_object('drawing_ref', left(ln->'drawing_ref'->>'quote', 300));
      ELSIF jsonb_typeof(ln->'drawing_ref') = 'object' THEN nulled := nulled + 1;
      END IF;
      IF jsonb_typeof(ln->'comply') = 'object' AND public._tender_in_text(ln->'comply'->>'quote', ckey)
         AND (jsonb_typeof(ln->'comply'->'value') = 'boolean' OR nullif(btrim(coalesce(ln->'comply'->>'note', '')), '') IS NOT NULL) THEN
        IF jsonb_typeof(ln->'comply'->'value') = 'boolean' THEN fld := fld || jsonb_build_object('comply', (ln->'comply'->>'value')::boolean); END IF;
        IF nullif(btrim(coalesce(ln->'comply'->>'note', '')), '') IS NOT NULL THEN
          fld := fld || jsonb_build_object('comply_note', left(btrim(ln->'comply'->>'note'), 300));
        END IF;
        facts := facts || jsonb_build_object('comply', left(ln->'comply'->>'quote', 300));
      ELSIF jsonb_typeof(ln->'comply') = 'object' THEN nulled := nulled + 1;
      END IF;

      conf := CASE WHEN c.det_lines IS NOT NULL THEN 0.95
                   WHEN jsonb_typeof(ln->'confidence') = 'number' THEN round(least(greatest((ln->>'confidence')::numeric, 0), 0.95), 2)
                   ELSE 0.5 END;
      IF cardinality(flg) > 0 THEN conf := least(conf, 0.4); END IF;

      -- Drawing cross-check: found in an attached drawing's name or title block, missing, or not stated.
      dstat := 'not_stated'; ddoc := NULL;
      IF fld ? 'drawing_ref' THEN
        dkey := public.tender_norm_key(fld->>'drawing_ref');
        IF char_length(dkey) >= 3 THEN
          SELECT (x->>'document_id')::uuid INTO ddoc
            FROM jsonb_array_elements(r.files) x
           WHERE x->>'kind' = 'drawing' AND x->>'status' IN ('ok', 'truncated')
             AND (strpos(coalesce(x->>'name_key', ''), dkey) > 0 OR strpos(coalesce(x->>'title_key', ''), dkey) > 0)
           LIMIT 1;
        END IF;
        dstat := CASE WHEN ddoc IS NOT NULL THEN 'found' ELSE 'missing' END;
      END IF;

      dup := public.tender_norm_key(sign) || '|' || coalesce(qty::float8::text, '') || '|' || public.tender_norm_key(coalesce(unit_t, ''));
      ev := jsonb_build_object('document_id', c.document_id, 'locator', c.locator, 'source', left(coalesce(ln->>'source', ''), 40),
                               'quote', q, 'facts', facts, 'dup_key', dup,
                               'drawing_listed', (dstat = 'missing' AND dkey = ANY (listed)));

      -- An existing line of the file's BOQ with the same sign, quantity and unit: propose only the facts it lacks.
      kind_t := 'new_line'; tgt := NULL; patch := NULL;
      IF qty IS NOT NULL AND f.boq_revision_id IS NOT NULL THEN
        SELECT l.* INTO ex FROM public.boq_lines l
         WHERE l.revision_id = f.boq_revision_id
           AND public.tender_norm_key(l.sign_type) || '|' || coalesce(l.quantity::float8::text, '') || '|' || public.tender_norm_key(coalesce(l.unit, '')) = dup
         ORDER BY l.line_number, l.id LIMIT 1;
        IF FOUND THEN
          patch := '{}';
          IF fld ? 'finish' AND nullif(btrim(coalesce(ex.finish, '')), '') IS NULL THEN patch := patch || jsonb_build_object('finish', fld->'finish'); END IF;
          IF fld ? 'has_screen' AND NOT coalesce(ex.has_screen, false) THEN patch := patch || jsonb_build_object('has_screen', true); END IF;
          IF fld ? 'drawing_ref' AND nullif(btrim(coalesce(ex.drawing_ref, '')), '') IS NULL THEN patch := patch || jsonb_build_object('drawing_ref', fld->'drawing_ref'); END IF;
          IF fld ? 'comply' AND ex.comply IS NULL THEN patch := patch || jsonb_build_object('comply', fld->'comply'); END IF;
          IF fld ? 'comply_note' AND nullif(btrim(coalesce(ex.comply_note, '')), '') IS NULL THEN patch := patch || jsonb_build_object('comply_note', fld->'comply_note'); END IF;
          IF patch = '{}'::jsonb THEN no_change := no_change + 1; CONTINUE; END IF;
          kind_t := 'update_line'; tgt := ex.id; fld := patch;
          IF NOT fld ? 'drawing_ref' THEN dstat := 'not_stated'; ddoc := NULL; END IF;
        END IF;
      END IF;

      INSERT INTO public.boq_line_proposals (run_id, chunk_id, pricing_file_id, kind, target_line_id, origin, fields, evidence,
                                             confidence, flags, drawing_status, drawing_document_id, dedupe_key)
      VALUES (r.id, c.id, r.pricing_file_id, kind_t, tgt, CASE WHEN c.det_lines IS NOT NULL THEN 'sheet' ELSE 'model' END, fld, ev,
              conf, flg, dstat, ddoc, md5(c.id::text || '|' || ord::text || '|' || public.tender_norm_key(q)))
      ON CONFLICT (run_id, dedupe_key) DO NOTHING;
      GET DIAGNOSTICS ins = ROW_COUNT;
      IF ins > 0 THEN IF kind_t = 'new_line' THEN n_new := n_new + 1; ELSE n_upd := n_upd + 1; END IF; END IF;
    END LOOP;
  END LOOP;

  -- The same BOQ attached as a sheet and as a PDF: the copy from a later chunk of ANOTHER document is flagged.
  UPDATE public.boq_line_proposals p SET flags = array_append(p.flags, 'duplicate'), confidence = least(p.confidence, 0.4)
    FROM public.tender_read_chunks pc
   WHERE p.run_id = r.id AND p.kind = 'new_line' AND pc.id = p.chunk_id AND NOT 'duplicate' = ANY (p.flags)
     AND EXISTS (SELECT 1 FROM public.boq_line_proposals q JOIN public.tender_read_chunks qc ON qc.id = q.chunk_id
                  WHERE q.run_id = r.id AND q.kind = 'new_line' AND q.evidence->>'dup_key' = p.evidence->>'dup_key'
                    AND qc.document_id <> pc.document_id AND (qc.seq, q.id) < (pc.seq, p.id));

  SELECT count(*) FILTER (WHERE status = 'pending'), count(*) FILTER (WHERE status = 'read'),
         count(*) FILTER (WHERE status = 'failed'), count(*) FILTER (WHERE status = 'skipped')
    INTO pending_n, read_n, failed_n, skipped_n FROM public.tender_read_chunks WHERE run_id = r.id;
  SELECT count(*), count(*) FILTER (WHERE 'duplicate' = ANY (flags)) INTO props, dups FROM public.boq_line_proposals WHERE run_id = r.id;

  UPDATE public.tender_read_runs SET
    status = CASE WHEN pending_n > 0 THEN 'reading' WHEN read_n = 0 THEN 'failed' ELSE 'ready' END,
    finished_at = CASE WHEN pending_n > 0 THEN NULL ELSE now() END,
    stats = jsonb_build_object('chunks_read', read_n, 'chunks_failed', failed_n, 'chunks_pending', pending_n, 'chunks_skipped', skipped_n,
                               'proposals', props, 'duplicates', dups, 'matched_no_change', no_change,
                               'dropped_unverified', dropped + agg_dropped, 'nulled_facts', nulled,
                               'drawings_found', (SELECT count(*) FROM public.boq_line_proposals WHERE run_id = r.id AND drawing_status = 'found'),
                               'drawings_missing', (SELECT count(*) FROM public.boq_line_proposals WHERE run_id = r.id AND drawing_status = 'missing'))
   WHERE id = r.id
   RETURNING * INTO r;

  -- A newer finished reading replaces older ones: their undecided proposals go stale; decided ones stay as history.
  IF r.status = 'ready' THEN
    UPDATE public.boq_line_proposals SET status = 'stale'
     WHERE pricing_file_id = r.pricing_file_id AND run_id <> r.id AND status = 'pending'
       AND run_id IN (SELECT id FROM public.tender_read_runs WHERE pricing_file_id = r.pricing_file_id AND created_at < r.created_at);
    UPDATE public.tender_read_runs SET status = 'superseded'
     WHERE pricing_file_id = r.pricing_file_id AND id <> r.id AND created_at < r.created_at AND status IN ('ready', 'reading');
  END IF;

  RETURN jsonb_build_object('run_id', r.id, 'status', r.status, 'stats', r.stats, 'new', n_new, 'updates', n_upd);
END $$;
REVOKE ALL ON FUNCTION public.tender_read_finalize(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tender_read_finalize(uuid) TO authenticated;

-- ---- 9. Apply: the only path from a proposal to a BOQ line, through the existing RPCs -------------------
-- _decisions: [{id, action: 'accept' | 'reject', patch?: {sign_type, description, quantity, unit, dimensions,
-- material, finish, location, has_screen, drawing_ref, comply, comply_note}}]. One transaction: if any
-- line is refused by pricing_boq_import / pricing_boq_line_update, nothing is applied or marked.
CREATE OR REPLACE FUNCTION public.tender_proposals_apply(_file_id uuid, _decisions jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  u uuid := auth.uid();
  m text;
  d jsonb; p public.boq_line_proposals;
  allowed constant text[] := ARRAY['sign_type','description','quantity','unit','dimensions','material','finish','location',
                                   'has_screen','drawing_ref','comply','comply_note'];
  eff jsonb; pt jsonb; applied jsonb;
  lines jsonb := '[]'::jsonb;
  news uuid[] := '{}'; new_eff jsonb[] := '{}'; new_st text[] := '{}'; new_ids uuid[];
  imp jsonb; rev uuid; ins integer; i integer; lid uuid; extra jsonb;
  n_new integer := 0; n_upd integer := 0; n_rej integer := 0; n_stale integer := 0;
  tgt_ok boolean;
BEGIN
  IF NOT public.has_app_access(u) OR NOT public.is_pricer(u) THEN
    RAISE EXCEPTION 'Only estimation or finance apply proposals. | تطبيق الاقتراحات للتقدير أو المالية.' USING ERRCODE = '42501';
  END IF;
  SELECT mode INTO m FROM public.tender_reader_settings WHERE id;
  IF m <> 'live' THEN
    RAISE EXCEPTION 'The tender reader is not live: proposals are for review only. | القارئ ليس فعلياً: الاقتراحات للاطلاع فقط.' USING ERRCODE = 'P0001';
  END IF;
  IF _decisions IS NULL OR jsonb_typeof(_decisions) <> 'array' OR jsonb_array_length(_decisions) = 0 OR jsonb_array_length(_decisions) > 200 THEN
    RAISE EXCEPTION 'Give 1 to 200 decisions. | أعطِ من 1 إلى 200 قراراً.' USING ERRCODE = '23514';
  END IF;

  -- Rejections first, then every accepted new line in one import, then the facts the import does not carry.
  FOR d IN SELECT x FROM jsonb_array_elements(_decisions) x LOOP
    IF jsonb_typeof(d) <> 'object' OR coalesce(d->>'id', '') !~ '^[0-9a-f-]{36}$' OR d->>'action' NOT IN ('accept', 'reject') THEN
      RAISE EXCEPTION 'A decision is not valid. | قرار غير صالح.' USING ERRCODE = '23514';
    END IF;
    SELECT * INTO p FROM public.boq_line_proposals WHERE id = (d->>'id')::uuid AND pricing_file_id = _file_id FOR UPDATE;
    IF NOT FOUND OR p.status <> 'pending' THEN
      RAISE EXCEPTION 'A proposal is not pending on this file (decided or replaced). | اقتراح غير معلّق على هذا الملف (حُسم أو استُبدل).' USING ERRCODE = '23514';
    END IF;
    IF d->>'action' = 'reject' THEN
      UPDATE public.boq_line_proposals SET status = 'rejected', decided_by = u, decided_at = now() WHERE id = p.id;
      n_rej := n_rej + 1;
      CONTINUE;
    END IF;
    pt := CASE WHEN jsonb_typeof(d->'patch') = 'object'
               THEN (SELECT coalesce(jsonb_object_agg(k, v), '{}'::jsonb) FROM jsonb_each(d->'patch') e(k, v) WHERE k = ANY (allowed))
               ELSE '{}'::jsonb END;
    eff := p.fields || pt;
    -- A cleared value (empty text, null) drops the key rather than blanking a required one.
    eff := (SELECT coalesce(jsonb_object_agg(k, v), '{}'::jsonb) FROM jsonb_each(eff) e(k, v)
             WHERE v <> 'null'::jsonb AND NOT (jsonb_typeof(v) = 'string' AND btrim(v #>> '{}') = ''));
    IF p.kind = 'new_line' THEN
      IF coalesce((eff->>'quantity')::numeric, 0) <= 0 THEN
        RAISE EXCEPTION 'A proposal needs a quantity above zero before it can be accepted. | الاقتراح يحتاج كمية أكبر من صفر قبل قبوله.' USING ERRCODE = '23514';
      END IF;
      lines := lines || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
        'sign_type', eff->'sign_type', 'description', eff->'description', 'quantity', eff->'quantity', 'unit', eff->'unit',
        'dimensions', eff->'dimensions', 'material', eff->'material', 'finish', eff->'finish', 'location', eff->'location',
        'has_screen', coalesce(eff->'has_screen', 'false'::jsonb))));
      news := news || p.id;
      new_eff := new_eff || eff;
      new_st := new_st || CASE WHEN pt <> '{}'::jsonb AND eff <> p.fields THEN 'edited' ELSE 'accepted' END;
    ELSE
      SELECT EXISTS (SELECT 1 FROM public.boq_lines l JOIN public.pricing_files f ON f.boq_revision_id = l.revision_id
                      WHERE l.id = p.target_line_id AND f.id = _file_id) INTO tgt_ok;
      IF NOT tgt_ok THEN
        UPDATE public.boq_line_proposals SET status = 'stale', decided_by = u, decided_at = now() WHERE id = p.id;
        n_stale := n_stale + 1;
        CONTINUE;
      END IF;
      extra := (SELECT coalesce(jsonb_object_agg(k, v), '{}'::jsonb) FROM jsonb_each(eff) e(k, v) WHERE k IN ('finish','has_screen','drawing_ref','comply','comply_note'));
      IF extra ? 'drawing_ref' THEN extra := extra || jsonb_build_object('drawing_missing', p.drawing_status = 'missing'); END IF;
      IF extra = '{}'::jsonb THEN
        UPDATE public.boq_line_proposals SET status = 'rejected', decided_by = u, decided_at = now() WHERE id = p.id;
        n_rej := n_rej + 1;
        CONTINUE;
      END IF;
      PERFORM public.pricing_boq_line_update(_file_id, p.target_line_id, extra);
      UPDATE public.boq_line_proposals SET status = CASE WHEN pt <> '{}'::jsonb AND eff <> p.fields THEN 'edited' ELSE 'accepted' END,
             applied_values = extra, decided_by = u, decided_at = now() WHERE id = p.id;
      n_upd := n_upd + 1;
    END IF;
  END LOOP;

  IF jsonb_array_length(lines) > 0 THEN
    imp := public.pricing_boq_import(_file_id, lines, false);
    rev := (imp->>'revision_id')::uuid;
    ins := (imp->>'inserted')::int;
    -- The new lines are the last `ins` of the revision, in the order sent.
    SELECT array_agg(id ORDER BY line_number) INTO new_ids
      FROM (SELECT id, line_number FROM public.boq_lines WHERE revision_id = rev ORDER BY line_number DESC LIMIT ins) z;
    IF new_ids IS NULL OR cardinality(new_ids) <> cardinality(news) THEN
      RAISE EXCEPTION 'The imported lines could not be matched to their proposals. | تعذّر مطابقة البنود المستوردة باقتراحاتها.' USING ERRCODE = 'P0001';
    END IF;
    FOR i IN 1 .. cardinality(news) LOOP
      lid := new_ids[i];
      eff := new_eff[i];
      extra := (SELECT coalesce(jsonb_object_agg(k, v), '{}'::jsonb) FROM jsonb_each(eff) e(k, v) WHERE k IN ('drawing_ref','comply','comply_note'));
      IF eff ? 'drawing_ref' THEN
        extra := extra || jsonb_build_object('drawing_missing', (SELECT drawing_status = 'missing' FROM public.boq_line_proposals WHERE id = news[i]));
      END IF;
      IF extra <> '{}'::jsonb THEN PERFORM public.pricing_boq_line_update(_file_id, lid, extra); END IF;
      UPDATE public.boq_line_proposals SET status = new_st[i], applied_values = eff, decided_by = u, decided_at = now() WHERE id = news[i];
      n_new := n_new + 1;
    END LOOP;
  END IF;

  INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after_value)
  SELECT u, 'user', 'tender_read.apply', 'opportunity', f.opportunity_id,
         jsonb_build_object('file_id', f.id, 'new_lines', n_new, 'updated_lines', n_upd, 'rejected', n_rej, 'stale', n_stale)
    FROM public.pricing_files f WHERE f.id = _file_id;
  RETURN jsonb_build_object('new_lines', n_new, 'updated_lines', n_upd, 'rejected', n_rej, 'stale', n_stale);
END $$;
REVOKE ALL ON FUNCTION public.tender_proposals_apply(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tender_proposals_apply(uuid, jsonb) TO authenticated;

-- ---- 10. Measurement: review outcomes (live) and the comparison with the final BOQ (shadow) ------------
CREATE OR REPLACE FUNCTION public.tender_read_scoreboard()
RETURNS TABLE (field text, proposed integer, kept integer, changed integer, rejected integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_app_access(auth.uid()) OR NOT (public.is_pricer(auth.uid()) OR coalesce(public.can_approve_final_price(auth.uid()), false)) THEN
    RAISE EXCEPTION 'Only pricers and the GM read the reader scoreboard. | لوحة القارئ للتقدير والمالية والمدير العام.' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT e.k::text,
         count(*)::int,
         (count(*) FILTER (WHERE p.status IN ('accepted', 'edited') AND p.applied_values -> e.k IS NOT DISTINCT FROM e.v))::int,
         (count(*) FILTER (WHERE p.status IN ('accepted', 'edited') AND p.applied_values -> e.k IS DISTINCT FROM e.v))::int,
         (count(*) FILTER (WHERE p.status = 'rejected'))::int
    FROM public.boq_line_proposals p CROSS JOIN LATERAL jsonb_each(p.fields) e(k, v)
   WHERE p.status IN ('accepted', 'edited', 'rejected')
   GROUP BY e.k ORDER BY e.k;
END $$;
REVOKE ALL ON FUNCTION public.tender_read_scoreboard() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tender_read_scoreboard() TO authenticated;

-- Shadow: the file's latest reading against the BOQ lines a human ended up with. A proposal "matches" a
-- final line with the same sign type, quantity and unit; precision = matched / proposals, recall = matched / final lines.
CREATE OR REPLACE FUNCTION public.tender_read_shadow_report(_file_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.tender_read_runs; f public.pricing_files; res jsonb;
BEGIN
  IF NOT public.has_app_access(auth.uid()) OR NOT (public.is_pricer(auth.uid()) OR coalesce(public.can_approve_final_price(auth.uid()), false)) THEN
    RAISE EXCEPTION 'Only pricers and the GM read the shadow report. | تقرير الظل للتقدير والمالية والمدير العام.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO f FROM public.pricing_files WHERE id = _file_id;
  SELECT * INTO r FROM public.tender_read_runs WHERE pricing_file_id = _file_id AND status IN ('ready', 'reading') ORDER BY created_at DESC LIMIT 1;
  IF NOT FOUND OR f.boq_revision_id IS NULL THEN
    RETURN jsonb_build_object('run_id', r.id, 'final_lines', 0, 'proposals', 0, 'matched', 0);
  END IF;
  WITH fin AS (
    SELECT l.id, l.has_screen, l.finish, l.drawing_ref, l.comply,
           public.tender_norm_key(l.sign_type) || '|' || coalesce(l.quantity::float8::text, '') || '|' || public.tender_norm_key(coalesce(l.unit, '')) AS k
      FROM public.boq_lines l WHERE l.revision_id = f.boq_revision_id),
  props AS (
    SELECT p.id, p.fields, p.evidence->>'dup_key' AS k FROM public.boq_line_proposals p WHERE p.run_id = r.id AND p.kind = 'new_line'),
  pair AS (
    SELECT props.*, (SELECT fin.id FROM fin WHERE fin.k = props.k ORDER BY fin.id LIMIT 1) AS line_id FROM props)
  SELECT jsonb_build_object(
    'run_id', r.id,
    'mode', r.mode,
    'final_lines', (SELECT count(*) FROM fin),
    'proposals', (SELECT count(*) FROM pair),
    'matched', (SELECT count(*) FROM pair WHERE line_id IS NOT NULL),
    'final_lines_without_proposal', (SELECT count(*) FROM fin WHERE NOT EXISTS (SELECT 1 FROM props WHERE props.k = fin.k)),
    'facts', jsonb_build_object(
      'has_screen', jsonb_build_object(
         'agree', (SELECT count(*) FROM pair JOIN fin ON fin.id = pair.line_id WHERE coalesce((pair.fields->>'has_screen')::boolean, false) = fin.has_screen),
         'differ', (SELECT count(*) FROM pair JOIN fin ON fin.id = pair.line_id WHERE coalesce((pair.fields->>'has_screen')::boolean, false) <> fin.has_screen)),
      'finish', jsonb_build_object(
         'agree', (SELECT count(*) FROM pair JOIN fin ON fin.id = pair.line_id WHERE pair.fields ? 'finish' AND public.tender_norm_key(fin.finish) = public.tender_norm_key(pair.fields->>'finish')),
         'differ', (SELECT count(*) FROM pair JOIN fin ON fin.id = pair.line_id WHERE pair.fields ? 'finish' AND public.tender_norm_key(coalesce(fin.finish, '')) <> public.tender_norm_key(pair.fields->>'finish'))),
      'drawing_ref', jsonb_build_object(
         'agree', (SELECT count(*) FROM pair JOIN fin ON fin.id = pair.line_id WHERE pair.fields ? 'drawing_ref' AND public.tender_norm_key(fin.drawing_ref) = public.tender_norm_key(pair.fields->>'drawing_ref')),
         'differ', (SELECT count(*) FROM pair JOIN fin ON fin.id = pair.line_id WHERE pair.fields ? 'drawing_ref' AND public.tender_norm_key(coalesce(fin.drawing_ref, '')) <> public.tender_norm_key(pair.fields->>'drawing_ref'))),
      'comply', jsonb_build_object(
         'agree', (SELECT count(*) FROM pair JOIN fin ON fin.id = pair.line_id WHERE pair.fields ? 'comply' AND fin.comply IS NOT DISTINCT FROM (pair.fields->>'comply')::boolean),
         'differ', (SELECT count(*) FROM pair JOIN fin ON fin.id = pair.line_id WHERE pair.fields ? 'comply' AND fin.comply IS DISTINCT FROM (pair.fields->>'comply')::boolean))))
    INTO res;
  RETURN res;
END $$;
REVOKE ALL ON FUNCTION public.tender_read_shadow_report(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tender_read_shadow_report(uuid) TO authenticated;
