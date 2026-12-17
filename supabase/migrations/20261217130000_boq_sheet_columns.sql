-- BOQ sheet columns (2026-12-17, Ahmed Zaid's notes 9, 11, 12, 13, 14).
--
-- 1. Real columns the system understands (the AI reader fills them later):
--      comply (yes / no / not stated) + comply_note, drawing_ref + drawing_missing.
--    `finish` (paint) already exists; it only joins the edit whitelist here.
-- 2. Free, user-defined columns like Excel. The values live in boq_lines.extra (jsonb,
--    keyed by a stable column key) and the definitions (key, name, type) in
--    boqs.extra_columns (jsonb). jsonb because a free column is only ever read and written
--    whole with its line, never filtered, priced or joined on; a typed table would add a
--    join to every sheet read and one more table for the supplier isolation sweep to cover.
--    The definitions sit on the BOQ, not on one revision, so a client round or a frozen
--    revision's successor inherits them with no copy step. Renaming a column relabels it
--    in every revision; the values of a frozen revision are never touched.
-- 3. Nothing here reaches a supplier: the portal functions name the columns they return,
--    and no supplier role can read boq_lines or boqs (supplier_isolation_sweep).
--
-- Edits go through pricing_boq_line_update (whitelist extended) and three column RPCs,
-- package review only, audited. The two functions that copy lines into a new revision
-- (pricing_boq_import, pricing_file_client_round) now carry the new columns too.

ALTER TABLE public.boq_lines
  ADD COLUMN IF NOT EXISTS comply          boolean,
  ADD COLUMN IF NOT EXISTS comply_note     text CHECK (comply_note IS NULL OR char_length(comply_note) <= 500),
  ADD COLUMN IF NOT EXISTS drawing_ref     text CHECK (drawing_ref IS NULL OR char_length(drawing_ref) <= 200),
  ADD COLUMN IF NOT EXISTS drawing_missing boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS extra           jsonb   NOT NULL DEFAULT '{}'::jsonb
    CONSTRAINT boq_lines_extra_object CHECK (jsonb_typeof(extra) = 'object' AND pg_column_size(extra) <= 16000);
ALTER TABLE public.boqs
  ADD COLUMN IF NOT EXISTS extra_columns   jsonb   NOT NULL DEFAULT '[]'::jsonb
    CONSTRAINT boqs_extra_columns_array CHECK (jsonb_typeof(extra_columns) = 'array' AND jsonb_array_length(extra_columns) <= 12);

-- boq_lines and boqs use COLUMN-level SELECT grants (a cost column added later is not
-- granted by default). None of these is cost: grant them by name. Row security still
-- limits who reads a line (can_read_boq), which excludes suppliers.
GRANT SELECT (comply, comply_note, drawing_ref, drawing_missing, extra) ON public.boq_lines TO authenticated;
GRANT SELECT (extra_columns) ON public.boqs TO authenticated;

-- ---- pricing_boq_line_update: the whitelist now includes finish, comply, comply_note, drawing_ref, drawing_missing, extra ----
CREATE OR REPLACE FUNCTION public.pricing_boq_line_update(_file_id uuid, _line_id uuid, _patch jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  u uuid := auth.uid();
  f public.pricing_files;
  k text;
  v text;
  allowed text[] := ARRAY['sign_type','description','dimensions','material','location','quantity','unit',
                          'install_type','width_mm','height_mm','weight_kg','mount_height_m','has_screen','needs_floor_cut',
                          'finish','comply','comply_note','drawing_ref','drawing_missing','extra'];
  defs jsonb; cur jsonb; new_extra jsonb; d jsonb; ev text; ek text; ev_json jsonb;
  new_comply boolean;
BEGIN
  IF NOT public.has_app_access(u) OR NOT public.is_pricer(u) THEN
    RAISE EXCEPTION 'Only estimation or finance may edit BOQ lines. | تعديل بنود الكميات يقتصر على التقدير أو المالية.'
      USING ERRCODE = '42501';
  END IF;
  IF _patch IS NULL OR jsonb_typeof(_patch) <> 'object' OR _patch = '{}'::jsonb THEN
    RAISE EXCEPTION 'Nothing to change. | لا يوجد ما يُعدَّل.' USING ERRCODE = '23514';
  END IF;
  FOR k IN SELECT jsonb_object_keys(_patch) LOOP
    IF NOT (k = ANY (allowed)) THEN
      RAISE EXCEPTION 'Column % cannot be edited here. | لا يمكن تعديل العمود % هنا.', k, k USING ERRCODE = '23514';
    END IF;
  END LOOP;
  SELECT * INTO f FROM public.pricing_files WHERE id = _file_id FOR UPDATE;
  IF NOT FOUND OR f.state <> 'package_review' THEN
    RAISE EXCEPTION 'BOQ lines are changed during package review. | تُعدَّل بنود الكميات أثناء دراسة الباكيج.'
      USING ERRCODE = 'P0001';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.boq_lines l WHERE l.id = _line_id AND l.revision_id = f.boq_revision_id) THEN
    RAISE EXCEPTION 'That line is not in this file''s BOQ. | هذا البند ليس في كميات هذا الملف.' USING ERRCODE = '23514';
  END IF;
  IF EXISTS (SELECT 1 FROM public.supplier_quote_lines sl WHERE sl.boq_line_id = _line_id) THEN
    RAISE EXCEPTION 'A supplier quote prices this line; it cannot be edited. | عرض مورّد يسعّر هذا البند؛ لا يمكن تعديله.'
      USING ERRCODE = 'P0001';
  END IF;
  IF _patch ? 'sign_type' AND btrim(coalesce(_patch->>'sign_type', '')) = '' THEN
    RAISE EXCEPTION 'The sign type cannot be empty. | نوع اللوحة لا يمكن أن يكون فارغاً.' USING ERRCODE = '23514';
  END IF;
  IF _patch ? 'quantity' AND coalesce(nullif(btrim(_patch->>'quantity'), '')::numeric, 0) <= 0 THEN
    RAISE EXCEPTION 'The quantity must be above zero. | الكمية يجب أن تكون أكبر من صفر.' USING ERRCODE = '23514';
  END IF;

  -- Yes / no / not stated; JSON true and false, "yes" and "no", or empty.
  IF _patch ? 'comply' THEN
    v := lower(btrim(coalesce(_patch->>'comply', '')));
    IF v NOT IN ('true','yes','false','no','') THEN
      RAISE EXCEPTION 'Comply is yes, no or empty. | المطابقة نعم أو لا أو فارغة.' USING ERRCODE = '23514';
    END IF;
    new_comply := CASE WHEN v IN ('true','yes') THEN true WHEN v IN ('false','no') THEN false END;
  END IF;
  -- Free columns: {"<column key>": value}. Each key must be defined on this BOQ; an empty value clears the cell.
  IF _patch ? 'extra' THEN
    IF jsonb_typeof(_patch->'extra') <> 'object' THEN
      RAISE EXCEPTION 'Free column values come as an object. | قيم الأعمدة الحرة تأتي ككائن.' USING ERRCODE = '23514';
    END IF;
    SELECT b.extra_columns INTO defs FROM public.boq_revisions r JOIN public.boqs b ON b.id = r.boq_id WHERE r.id = f.boq_revision_id;
    SELECT l.extra INTO cur FROM public.boq_lines l WHERE l.id = _line_id;
    new_extra := coalesce(cur, '{}'::jsonb);
    FOR ek, ev_json IN SELECT key, value FROM jsonb_each(_patch->'extra') LOOP
      SELECT x INTO d FROM jsonb_array_elements(coalesce(defs, '[]'::jsonb)) x WHERE x->>'key' = ek;
      IF d IS NULL THEN
        RAISE EXCEPTION 'This BOQ has no such column. | لا يوجد هذا العمود في الكميات.' USING ERRCODE = '23514';
      END IF;
      ev := nullif(btrim(ev_json #>> '{}'), '');
      IF ev IS NULL THEN
        new_extra := new_extra - ek;
      ELSIF d->>'type' = 'number' THEN
        IF ev !~ '^-?[0-9]{1,12}([.][0-9]{1,4})?$' THEN
          RAISE EXCEPTION 'Column "%" takes a number. | العمود "%" يقبل رقماً.', d->>'name', d->>'name' USING ERRCODE = '23514';
        END IF;
        new_extra := new_extra || jsonb_build_object(ek, ev::numeric);
      ELSE
        IF char_length(ev) > 500 THEN
          RAISE EXCEPTION 'Column "%" is up to 500 characters. | العمود "%" حتى 500 حرف.', d->>'name', d->>'name' USING ERRCODE = '23514';
        END IF;
        new_extra := new_extra || jsonb_build_object(ek, ev);
      END IF;
    END LOOP;
  END IF;

  BEGIN
    -- boq_lines_guard refuses this once the revision is frozen.
    UPDATE public.boq_lines l SET
      sign_type       = CASE WHEN _patch ? 'sign_type'   THEN btrim(_patch->>'sign_type') ELSE l.sign_type END,
      description     = CASE WHEN _patch ? 'description' THEN nullif(btrim(_patch->>'description'), '') ELSE l.description END,
      dimensions      = CASE WHEN _patch ? 'dimensions'  THEN nullif(btrim(_patch->>'dimensions'), '') ELSE l.dimensions END,
      material        = CASE WHEN _patch ? 'material'    THEN nullif(btrim(_patch->>'material'), '') ELSE l.material END,
      location        = CASE WHEN _patch ? 'location'    THEN nullif(btrim(_patch->>'location'), '') ELSE l.location END,
      quantity        = CASE WHEN _patch ? 'quantity'    THEN (_patch->>'quantity')::numeric ELSE l.quantity END,
      unit            = CASE WHEN _patch ? 'unit'        THEN nullif(btrim(_patch->>'unit'), '') ELSE l.unit END,
      install_type    = CASE WHEN _patch ? 'install_type' THEN (nullif(btrim(_patch->>'install_type'), ''))::public.install_type ELSE l.install_type END,
      width_mm        = CASE WHEN _patch ? 'width_mm'    THEN (nullif(btrim(_patch->>'width_mm'), ''))::numeric ELSE l.width_mm END,
      height_mm       = CASE WHEN _patch ? 'height_mm'   THEN (nullif(btrim(_patch->>'height_mm'), ''))::numeric ELSE l.height_mm END,
      weight_kg       = CASE WHEN _patch ? 'weight_kg'   THEN (nullif(btrim(_patch->>'weight_kg'), ''))::numeric ELSE l.weight_kg END,
      mount_height_m  = CASE WHEN _patch ? 'mount_height_m' THEN (nullif(btrim(_patch->>'mount_height_m'), ''))::numeric ELSE l.mount_height_m END,
      has_screen      = CASE WHEN _patch ? 'has_screen'  THEN coalesce((_patch->>'has_screen')::boolean, false) ELSE l.has_screen END,
      needs_floor_cut = CASE WHEN _patch ? 'needs_floor_cut' THEN coalesce((_patch->>'needs_floor_cut')::boolean, false) ELSE l.needs_floor_cut END,
      finish          = CASE WHEN _patch ? 'finish'      THEN nullif(btrim(_patch->>'finish'), '') ELSE l.finish END,
      comply          = CASE WHEN _patch ? 'comply'      THEN new_comply ELSE l.comply END,
      comply_note     = CASE WHEN _patch ? 'comply_note' THEN nullif(btrim(_patch->>'comply_note'), '') ELSE l.comply_note END,
      drawing_ref     = CASE WHEN _patch ? 'drawing_ref' THEN nullif(btrim(_patch->>'drawing_ref'), '') ELSE l.drawing_ref END,
      drawing_missing = CASE WHEN _patch ? 'drawing_missing' THEN coalesce((_patch->>'drawing_missing')::boolean, false) ELSE l.drawing_missing END,
      extra           = CASE WHEN _patch ? 'extra'       THEN new_extra ELSE l.extra END
    WHERE l.id = _line_id;
  EXCEPTION
    WHEN check_violation OR numeric_value_out_of_range OR invalid_text_representation OR string_data_right_truncation THEN
      RAISE EXCEPTION 'A value is not valid for its column. | قيمة غير صالحة لهذا العمود.' USING ERRCODE = '23514';
  END;

  INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after_value)
  VALUES (u, 'user', 'pricing_file.boq_line_edited', 'opportunity', f.opportunity_id,
          jsonb_build_object('file_id', f.id, 'line_id', _line_id, 'changed', (SELECT jsonb_agg(x) FROM jsonb_object_keys(_patch) x)));
END $$;

-- ---- The two functions that copy lines into a new revision now copy the new columns (and free values) too ----
CREATE OR REPLACE FUNCTION public.pricing_boq_import(_file_id uuid, _lines jsonb, _replace boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); f public.pricing_files; rev public.boq_revisions;
        b_id uuid; prev uuid; src uuid; made uuid; next_no integer; first_no integer; n integer; copied integer := 0;
        bad_ord bigint; bad_why text[];
BEGIN
  IF NOT public.is_pricer(u) THEN
    RAISE EXCEPTION 'Only estimation or finance may enter BOQ lines. | إدخال بنود الكميات يقتصر على التقدير أو المالية.'
      USING ERRCODE = '42501';
  END IF;
  IF _lines IS NULL OR jsonb_typeof(_lines) <> 'array' OR jsonb_array_length(_lines) = 0 THEN
    RAISE EXCEPTION 'Add at least one line. | أضف بنداً واحداً على الأقل.' USING ERRCODE = '23514';
  END IF;
  IF jsonb_array_length(_lines) > 2000 THEN
    RAISE EXCEPTION 'At most 2000 lines at a time. | 2000 بند كحد أقصى في المرة.' USING ERRCODE = '23514';
  END IF;

  -- The first line that is not valid, with the reason in both languages.
  SELECT e.ord, x.why INTO bad_ord, bad_why
    FROM jsonb_array_elements(_lines) WITH ORDINALITY AS e(v, ord)
    CROSS JOIN LATERAL (SELECT public._pricing_boq_line_problem(e.v) AS why) x
   WHERE x.why IS NOT NULL
   ORDER BY e.ord LIMIT 1;
  IF bad_ord IS NOT NULL THEN
    RAISE EXCEPTION 'Line % is not valid: %. | السطر % غير صالح: %.', bad_ord, bad_why[1], bad_ord, bad_why[2]
      USING ERRCODE = '23514';
  END IF;

  SELECT * INTO f FROM public.pricing_files WHERE id = _file_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unknown pricing file. | ملف التسعير غير موجود.' USING ERRCODE = '23514';
  END IF;
  IF f.state <> 'package_review' THEN
    RAISE EXCEPTION 'BOQ lines are entered during package review. | تُدخل بنود الكميات أثناء دراسة الباكيج.'
      USING ERRCODE = 'P0001';
  END IF;

  IF f.boq_revision_id IS NOT NULL THEN
    SELECT * INTO rev FROM public.boq_revisions WHERE id = f.boq_revision_id FOR NO KEY UPDATE;
    IF rev.superseded_by IS NOT NULL OR NOT rev.is_current THEN
      RAISE EXCEPTION 'This file''s BOQ revision was replaced by a newer one; attach the current one. | استُبدل إصدار الكميات في هذا الملف بإصدار أحدث؛ اربط الإصدار الحالي.'
        USING ERRCODE = 'P0001';
    END IF;
  END IF;
  IF rev.id IS NULL THEN
    -- No revision on the file: a BOQ of its own, revision 1. The deal's current
    -- revision (the latest, if several BOQs have one) is only read, never
    -- superseded or changed: it stays Phase 7A's.
    SELECT cr.id INTO src
      FROM public.boqs b JOIN public.boq_revisions cr ON cr.boq_id = b.id AND cr.is_current
     WHERE b.related_opportunity_id = f.opportunity_id
     ORDER BY cr.created_at DESC, cr.id DESC
     LIMIT 1;
    INSERT INTO public.boqs (related_opportunity_id, title, source, created_by)
    VALUES (f.opportunity_id, 'Pricing BOQ', 'pricing_file', u) RETURNING id INTO b_id;
    INSERT INTO public.boq_revisions (boq_id, revision_number, status, source_type, notes, created_by, is_current)
    VALUES (b_id, 1, 'draft', 'manual', 'Entered in the pricing file', u, true)
    RETURNING * INTO rev;
    made := rev.id;
    IF src IS NOT NULL AND NOT _replace THEN
      -- Appending: start from the deal's current lines (every column but the
      -- cost ones and the old selling price, which the grid rebuilds).
      INSERT INTO public.boq_lines (revision_id, line_number, sort_order, sign_type, description, dimensions,
                                    material, mounting, illumination, finish, location, quantity, unit,
                                    item_source, install_type, width_mm, height_mm,
                                    weight_kg, mount_height_m, has_screen, needs_floor_cut, comply, comply_note, drawing_ref, drawing_missing, extra)
      SELECT rev.id, l.line_number, l.sort_order, l.sign_type, l.description, l.dimensions,
             l.material, l.mounting, l.illumination, l.finish, l.location, l.quantity, l.unit,
             l.item_source, l.install_type, l.width_mm, l.height_mm,
             l.weight_kg, l.mount_height_m, l.has_screen, l.needs_floor_cut,
               l.comply, l.comply_note, l.drawing_ref, l.drawing_missing, '{}'::jsonb
        FROM public.boq_lines l WHERE l.revision_id = src
       ORDER BY l.line_number, l.sort_order, l.created_at, l.id;
      GET DIAGNOSTICS copied = ROW_COUNT;
    END IF;
    UPDATE public.pricing_files SET boq_revision_id = rev.id, updated_at = now() WHERE id = f.id;
  ELSIF rev.frozen_at IS NOT NULL THEN
    -- The file's own (or attached) revision is frozen: its BOQ's next draft
    -- revision, which supersedes it and becomes the BOQ's current one.
    b_id := rev.boq_id;
    SELECT r.id INTO prev FROM public.boq_revisions r WHERE r.boq_id = b_id AND r.is_current FOR NO KEY UPDATE;
    SELECT coalesce(max(r.revision_number), 0) + 1 INTO next_no FROM public.boq_revisions r WHERE r.boq_id = b_id;
    IF prev IS NOT NULL THEN
      UPDATE public.boq_revisions SET is_current = false WHERE id = prev;
    END IF;
    INSERT INTO public.boq_revisions (boq_id, revision_number, status, source_type, notes, created_by, is_current)
    VALUES (b_id, next_no, 'draft', 'manual', 'Entered in the pricing file', u, true)
    RETURNING * INTO rev;
    made := rev.id;
    IF prev IS NOT NULL THEN
      UPDATE public.boq_revisions SET superseded_by = rev.id, superseded_at = now() WHERE id = prev;
      IF NOT _replace THEN
        -- Adding to a revision that cannot change: the new one starts as a copy
        -- of it (every column but the cost ones and the old selling price, which
        -- the new round's grid rebuilds), so it replaces the whole set,
        -- not just the lines that were added.
        INSERT INTO public.boq_lines (revision_id, line_number, sort_order, sign_type, description, dimensions,
                                      material, mounting, illumination, finish, location, quantity, unit,
                                      item_source, install_type, width_mm, height_mm,
                                      weight_kg, mount_height_m, has_screen, needs_floor_cut, comply, comply_note, drawing_ref, drawing_missing, extra)
        SELECT rev.id, l.line_number, l.sort_order, l.sign_type, l.description, l.dimensions,
               l.material, l.mounting, l.illumination, l.finish, l.location, l.quantity, l.unit,
               l.item_source, l.install_type, l.width_mm, l.height_mm,
               l.weight_kg, l.mount_height_m, l.has_screen, l.needs_floor_cut,
               l.comply, l.comply_note, l.drawing_ref, l.drawing_missing, l.extra
          FROM public.boq_lines l WHERE l.revision_id = prev
         ORDER BY l.line_number, l.sort_order, l.created_at, l.id;
        GET DIAGNOSTICS copied = ROW_COUNT;
      END IF;
    END IF;
    UPDATE public.pricing_files SET boq_revision_id = rev.id, updated_at = now() WHERE id = f.id;
  END IF;

  IF _replace THEN
    IF EXISTS (SELECT 1 FROM public.supplier_quote_lines sl JOIN public.boq_lines l ON l.id = sl.boq_line_id
                WHERE l.revision_id = rev.id) THEN
      RAISE EXCEPTION 'A supplier quote prices these lines; they cannot be replaced. | عرض مورّد يسعّر هذه البنود؛ لا يمكن استبدالها.'
        USING ERRCODE = 'P0001';
    END IF;
    DELETE FROM public.boq_lines WHERE revision_id = rev.id;
  END IF;
  SELECT coalesce(max(l.line_number), 0) INTO first_no FROM public.boq_lines l WHERE l.revision_id = rev.id;

  INSERT INTO public.boq_lines (revision_id, line_number, sort_order, sign_type, description, dimensions,
                                material, mounting, illumination, finish, location, quantity, unit,
                                install_type, width_mm, height_mm, weight_kg, mount_height_m,
                                has_screen, needs_floor_cut, item_source)
  SELECT rev.id, first_no + e.ord, first_no + e.ord,
         btrim(e.v->>'sign_type'),
         nullif(btrim(e.v->>'description'), ''), nullif(btrim(e.v->>'dimensions'), ''),
         nullif(btrim(e.v->>'material'), ''), nullif(btrim(e.v->>'mounting'), ''),
         nullif(btrim(e.v->>'illumination'), ''), nullif(btrim(e.v->>'finish'), ''),
         nullif(btrim(e.v->>'location'), ''),
         (e.v->>'quantity')::numeric, nullif(btrim(e.v->>'unit'), ''),
         (nullif(e.v->>'install_type', ''))::public.install_type,
         (nullif(e.v->>'width_mm', ''))::numeric, (nullif(e.v->>'height_mm', ''))::numeric,
         (nullif(e.v->>'weight_kg', ''))::numeric, (nullif(e.v->>'mount_height_m', ''))::numeric,
         coalesce((e.v->>'has_screen')::boolean, false), coalesce((e.v->>'needs_floor_cut')::boolean, false),
         'pricing_file'
    FROM jsonb_array_elements(_lines) WITH ORDINALITY AS e(v, ord);
  GET DIAGNOSTICS n = ROW_COUNT;

  INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after_value)
  VALUES (u, 'user', 'pricing_file.boq_lines_entered', 'opportunity', f.opportunity_id,
          jsonb_build_object('file_id', f.id, 'revision_id', rev.id, 'created_revision_id', made,
                             'superseded_revision_id', prev, 'copied_from_revision_id', coalesce(prev, src),
                             'copied_forward', copied,
                             'inserted', n, 'replaced', _replace));
  RETURN jsonb_build_object('revision_id', rev.id, 'revision_number', rev.revision_number, 'inserted', n);
END $$;

CREATE OR REPLACE FUNCTION public.pricing_file_client_round(_file_id uuid, _note text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); f public.pricing_files; old_rev public.boq_revisions; new_rev public.boq_revisions;
        n text := nullif(btrim(_note), ''); next_no int;
BEGIN
  IF NOT public.is_pricer(u) THEN
    RAISE EXCEPTION 'Estimation or finance opens a client round. | جولة العميل يفتحها التقدير أو المالية.' USING ERRCODE = '42501';
  END IF;
  IF n IS NULL THEN
    RAISE EXCEPTION 'Say what the client changed. | اذكر ما غيّره العميل.' USING ERRCODE = '23514';
  END IF;
  SELECT * INTO f FROM public.pricing_files WHERE id = _file_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown pricing file. | ملف التسعير غير موجود.' USING ERRCODE = '23514'; END IF;
  IF f.state <> 'quoted' THEN
    RAISE EXCEPTION 'A client round starts from a quoted file. | جولة العميل تبدأ من ملف صدر عرضه.' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO old_rev FROM public.boq_revisions WHERE id = f.boq_revision_id FOR NO KEY UPDATE;
  SELECT coalesce(max(r.revision_number), 0) + 1 INTO next_no FROM public.boq_revisions r WHERE r.boq_id = old_rev.boq_id;
  -- Whatever revision is current on this BOQ gives way to the new one.
  UPDATE public.boq_revisions SET is_current = false WHERE boq_id = old_rev.boq_id AND is_current;
  INSERT INTO public.boq_revisions (boq_id, revision_number, status, source_type, notes, created_by, is_current)
  VALUES (old_rev.boq_id, next_no, 'draft', 'manual', 'Client round: ' || left(n, 200), u, true)
  RETURNING * INTO new_rev;
  UPDATE public.boq_revisions SET superseded_by = new_rev.id, superseded_at = now()
   WHERE id = old_rev.id AND superseded_by IS NULL;
  -- The copy pricing_boq_import makes: every column but the cost ones and the old
  -- selling price, which the new round's grid rebuilds.
  INSERT INTO public.boq_lines (revision_id, line_number, sort_order, sign_type, description, dimensions,
                                material, mounting, illumination, finish, location, quantity, unit,
                                item_source, install_type, width_mm, height_mm,
                                weight_kg, mount_height_m, has_screen, needs_floor_cut, comply, comply_note, drawing_ref, drawing_missing, extra)
  SELECT new_rev.id, l.line_number, l.sort_order, l.sign_type, l.description, l.dimensions,
         l.material, l.mounting, l.illumination, l.finish, l.location, l.quantity, l.unit,
         l.item_source, l.install_type, l.width_mm, l.height_mm,
         l.weight_kg, l.mount_height_m, l.has_screen, l.needs_floor_cut,
               l.comply, l.comply_note, l.drawing_ref, l.drawing_missing, l.extra
    FROM public.boq_lines l WHERE l.revision_id = old_rev.id
   ORDER BY l.line_number, l.sort_order, l.created_at, l.id;

  UPDATE public.pricing_files SET boq_revision_id = new_rev.id, updated_at = now() WHERE id = f.id RETURNING * INTO f;
  INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after_value)
  VALUES (u, 'user', 'pricing_file.client_round', 'opportunity', f.opportunity_id,
          jsonb_build_object('file_id', f.id, 'from_revision', old_rev.id, 'to_revision', new_rev.id));
  RETURN to_jsonb(public._pricing_file_apply(f, 'package_review', u, n));
END $$;

-- ---- Free columns: add / rename / delete (package review, an unfrozen current revision) ----
-- Returns the BOQ's id with its row locked; every column RPC starts here.
CREATE OR REPLACE FUNCTION public._boq_columns_target(_file_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); f public.pricing_files; rev public.boq_revisions;
BEGIN
  IF NOT public.has_app_access(u) OR NOT public.is_pricer(u) THEN
    RAISE EXCEPTION 'Only estimation or finance may change BOQ columns. | تعديل أعمدة الكميات يقتصر على التقدير أو المالية.'
      USING ERRCODE = '42501';
  END IF;
  SELECT * INTO f FROM public.pricing_files WHERE id = _file_id FOR UPDATE;
  IF NOT FOUND OR f.state <> 'package_review' OR f.boq_revision_id IS NULL THEN
    RAISE EXCEPTION 'BOQ columns are changed during package review. | تُعدَّل أعمدة الكميات أثناء دراسة الباكيج.'
      USING ERRCODE = 'P0001';
  END IF;
  SELECT * INTO rev FROM public.boq_revisions WHERE id = f.boq_revision_id;
  IF rev.frozen_at IS NOT NULL OR rev.superseded_by IS NOT NULL OR NOT rev.is_current THEN
    RAISE EXCEPTION 'This BOQ revision cannot change; open a new one by adding a line. | لا يمكن تعديل هذا الإصدار؛ افتح إصداراً جديداً بإضافة بند.'
      USING ERRCODE = 'P0001';
  END IF;
  PERFORM 1 FROM public.boqs WHERE id = rev.boq_id FOR UPDATE;
  RETURN rev.boq_id;
END $$;
REVOKE ALL ON FUNCTION public._boq_columns_target(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public._boq_column_name_ok(_name text, _defs jsonb, _except text DEFAULT NULL)
RETURNS text LANGUAGE plpgsql STABLE SET search_path = public AS $$
DECLARE n text := btrim(coalesce(_name, ''));
BEGIN
  IF n = '' OR char_length(n) > 40 THEN
    RAISE EXCEPTION 'A column name is 1 to 40 characters. | اسم العمود من 1 إلى 40 حرفاً.' USING ERRCODE = '23514';
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(_defs) x WHERE lower(x->>'name') = lower(n) AND x->>'key' IS DISTINCT FROM _except) THEN
    RAISE EXCEPTION 'There is already a column with this name. | يوجد عمود بهذا الاسم.' USING ERRCODE = '23514';
  END IF;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION public._boq_column_name_ok(text, jsonb, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.pricing_boq_column_add(_file_id uuid, _name text, _type text DEFAULT 'text')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); b_id uuid; defs jsonb; n text; k text; col jsonb; opp uuid;
BEGIN
  IF NOT public.is_pricer(auth.uid()) THEN
    RAISE EXCEPTION 'Only estimation or finance may change BOQ columns. | تعديل أعمدة الكميات يقتصر على التقدير أو المالية.'
      USING ERRCODE = '42501';
  END IF;
  IF _type IS NULL OR _type NOT IN ('text','number') THEN
    RAISE EXCEPTION 'A column holds text or numbers. | العمود نص أو أرقام.' USING ERRCODE = '23514';
  END IF;
  b_id := public._boq_columns_target(_file_id);
  SELECT extra_columns INTO defs FROM public.boqs WHERE id = b_id;
  IF jsonb_array_length(defs) >= 12 THEN
    RAISE EXCEPTION 'At most 12 extra columns. | 12 عموداً إضافياً كحد أقصى.' USING ERRCODE = '23514';
  END IF;
  n := public._boq_column_name_ok(_name, defs);
  k := 'c' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  col := jsonb_build_object('key', k, 'name', n, 'type', _type);
  UPDATE public.boqs SET extra_columns = defs || jsonb_build_array(col), updated_at = now() WHERE id = b_id;
  SELECT opportunity_id INTO opp FROM public.pricing_files WHERE id = _file_id;
  INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after_value)
  VALUES (u, 'user', 'pricing_file.boq_column_added', 'opportunity', opp, jsonb_build_object('file_id', _file_id, 'column', col));
  RETURN col;
END $$;
REVOKE ALL ON FUNCTION public.pricing_boq_column_add(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pricing_boq_column_add(uuid, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.pricing_boq_column_rename(_file_id uuid, _key text, _name text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); b_id uuid; defs jsonb; n text; opp uuid;
BEGIN
  IF NOT public.is_pricer(auth.uid()) THEN
    RAISE EXCEPTION 'Only estimation or finance may change BOQ columns. | تعديل أعمدة الكميات يقتصر على التقدير أو المالية.'
      USING ERRCODE = '42501';
  END IF;
  b_id := public._boq_columns_target(_file_id);
  SELECT extra_columns INTO defs FROM public.boqs WHERE id = b_id;
  IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(defs) x WHERE x->>'key' = _key) THEN
    RAISE EXCEPTION 'This BOQ has no such column. | لا يوجد هذا العمود في الكميات.' USING ERRCODE = '23514';
  END IF;
  n := public._boq_column_name_ok(_name, defs, _key);
  UPDATE public.boqs SET updated_at = now(), extra_columns = (
    SELECT jsonb_agg(CASE WHEN x->>'key' = _key THEN x || jsonb_build_object('name', n) ELSE x END ORDER BY o)
      FROM jsonb_array_elements(defs) WITH ORDINALITY t(x, o)) WHERE id = b_id;
  SELECT opportunity_id INTO opp FROM public.pricing_files WHERE id = _file_id;
  INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after_value)
  VALUES (u, 'user', 'pricing_file.boq_column_renamed', 'opportunity', opp, jsonb_build_object('file_id', _file_id, 'key', _key, 'name', n));
END $$;
REVOKE ALL ON FUNCTION public.pricing_boq_column_rename(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pricing_boq_column_rename(uuid, text, text) TO authenticated;

-- Deleting a column deletes its values from this revision's lines. Earlier revisions are frozen and keep theirs, unseen.
CREATE OR REPLACE FUNCTION public.pricing_boq_column_delete(_file_id uuid, _key text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); b_id uuid; defs jsonb; opp uuid; rev uuid; cleared integer;
BEGIN
  IF NOT public.is_pricer(auth.uid()) THEN
    RAISE EXCEPTION 'Only estimation or finance may change BOQ columns. | تعديل أعمدة الكميات يقتصر على التقدير أو المالية.'
      USING ERRCODE = '42501';
  END IF;
  b_id := public._boq_columns_target(_file_id);
  SELECT extra_columns INTO defs FROM public.boqs WHERE id = b_id;
  IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(defs) x WHERE x->>'key' = _key) THEN
    RAISE EXCEPTION 'This BOQ has no such column. | لا يوجد هذا العمود في الكميات.' USING ERRCODE = '23514';
  END IF;
  SELECT boq_revision_id, opportunity_id INTO rev, opp FROM public.pricing_files WHERE id = _file_id;
  UPDATE public.boq_lines SET extra = extra - _key WHERE revision_id = rev AND extra ? _key;
  GET DIAGNOSTICS cleared = ROW_COUNT;
  UPDATE public.boqs SET updated_at = now(), extra_columns = coalesce((
    SELECT jsonb_agg(x ORDER BY o) FROM jsonb_array_elements(defs) WITH ORDINALITY t(x, o) WHERE x->>'key' <> _key), '[]'::jsonb)
   WHERE id = b_id;
  INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after_value)
  VALUES (u, 'user', 'pricing_file.boq_column_deleted', 'opportunity', opp,
          jsonb_build_object('file_id', _file_id, 'key', _key, 'values_cleared', cleared));
END $$;
REVOKE ALL ON FUNCTION public.pricing_boq_column_delete(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pricing_boq_column_delete(uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.pricing_boq_line_update(uuid, uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pricing_boq_line_update(uuid, uuid, jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.pricing_boq_import(uuid, jsonb, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pricing_boq_import(uuid, jsonb, boolean) TO authenticated;
REVOKE ALL ON FUNCTION public.pricing_file_client_round(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pricing_file_client_round(uuid, text) TO authenticated;
