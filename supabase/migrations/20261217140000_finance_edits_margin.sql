-- Finance edits margins (Mo, 2026-12-17, Ahmed Zaid's note 16): per line (pricing_file_set_line) and per
-- file (pricing_file_set_inputs.default_margin_pct), in the selling build, never below the margin floor.
--   * The floor is enforced for finance as a hard refusal (23514). The GM can still go below it; that
--     route is unchanged: pricing_file_propose takes a justification and the internal_prices floor guard
--     records it.
--   * A typed selling price stays the GM's, and so does a margin on a line where the GM typed a price
--     (finance would otherwise clear it: a margin replaces the typed price on that line).
--   * pricing_file_build_price and pricing_file_propose are unchanged and GM-only. The figure_set_by seal
--     still names whoever built the figure (the GM), so the finance reviewer is never the person who set
--     the figure they approve. Finance edits an input; the GM's build and propose are what seal it.
--   * Express lane (20261217110000): finance approves that figure and the system stamps it (figure_set_agent),
--     so a margin finance typed would become the system's figure under finance's own approval. In an express
--     file only the GM sets margins, exactly as before this change.
-- The two functions below are the latest definitions with only the margin gate changed.

CREATE OR REPLACE FUNCTION public.pricing_file_set_line(_file_id uuid, _boq_line_id uuid, _choice jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); f public.pricing_files; l public.pricing_file_lines; k text;
        selling_keys boolean; is_gm boolean; floor_pct numeric;
BEGIN
  IF NOT coalesce(public.is_pricer(u) OR public.can_approve_final_price(u), false) THEN
    RAISE EXCEPTION 'Not allowed. | غير مسموح.' USING ERRCODE = '42501';
  END IF;
  IF NOT coalesce(public.can_read_commercial_cost(u), false) THEN
    RAISE EXCEPTION 'Line choices need cost access. | اختيارات البنود تحتاج صلاحية رؤية التكلفة.' USING ERRCODE = '42501';
  END IF;
  IF _choice IS NULL OR jsonb_typeof(_choice) <> 'object' THEN
    RAISE EXCEPTION 'A line choice is an object. | اختيار البند كائن.' USING ERRCODE = '23514';
  END IF;
  FOR k IN SELECT jsonb_object_keys(_choice) LOOP
    IF k NOT IN ('use_screen_price','install_type','margin_pct','selling_price') THEN
      RAISE EXCEPTION 'Unknown line choice %. | اختيار غير معروف: %.', k, k USING ERRCODE = '23514';
    END IF;
  END LOOP;
  selling_keys := _choice ? 'margin_pct' OR _choice ? 'selling_price';
  is_gm := coalesce(public.can_approve_final_price(u), false);
  -- Mo, 2026-12-17: finance sets margins too, under the floor. A typed selling price stays the GM's,
  -- and so does building and proposing the price (the figure_set_by seal is untouched: finance edits
  -- an input, the GM's build stamps the figure).
  IF selling_keys AND NOT is_gm THEN
    IF NOT coalesce(public.can_set_pricing_margins(u), false) THEN
      RAISE EXCEPTION 'Only the GM or finance set margins. | الهوامش يضعها المدير العام أو المالية.' USING ERRCODE = '42501';
    END IF;
    IF _choice ? 'selling_price' THEN
      RAISE EXCEPTION 'The GM sets selling prices. | أسعار البيع يضعها المدير العام.' USING ERRCODE = '42501';
    END IF;
  END IF;
  IF (_choice ? 'use_screen_price' AND jsonb_typeof(_choice->'use_screen_price') NOT IN ('boolean','null'))
     OR (_choice ? 'margin_pct' AND jsonb_typeof(_choice->'margin_pct') NOT IN ('number','null'))
     OR (_choice ? 'selling_price' AND jsonb_typeof(_choice->'selling_price') NOT IN ('number','null'))
     OR (_choice ? 'install_type' AND jsonb_typeof(_choice->'install_type') NOT IN ('string','null'))
     OR (nullif(_choice->>'install_type','') IS NOT NULL
         AND NOT ((_choice->>'install_type') = ANY (enum_range(NULL::public.install_type)::text[]))) THEN
    RAISE EXCEPTION 'A line choice has the wrong type. | نوع أحد اختيارات البند غير صحيح.' USING ERRCODE = '23514';
  END IF;
  IF (jsonb_typeof(_choice->'margin_pct') = 'number'
      AND ((_choice->>'margin_pct')::numeric <= -100 OR (_choice->>'margin_pct')::numeric >= 100))
     OR (jsonb_typeof(_choice->'selling_price') = 'number'
         AND ((_choice->>'selling_price')::numeric <= 0 OR (_choice->>'selling_price')::numeric >= 100000000000000)) THEN
    RAISE EXCEPTION 'A line choice is out of range. | أحد اختيارات البند خارج النطاق.' USING ERRCODE = '23514';
  END IF;
  IF jsonb_typeof(_choice->'margin_pct') = 'number' AND jsonb_typeof(_choice->'selling_price') = 'number' THEN
    RAISE EXCEPTION 'A line has a margin or a selling price, not both. | للبند هامش أو سعر بيع، لا الاثنان.' USING ERRCODE = '23514';
  END IF;
  SELECT * INTO f FROM public.pricing_files WHERE id = _file_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unknown pricing file. | ملف التسعير غير موجود.' USING ERRCODE = '23514';
  END IF;
  IF f.state::text NOT IN ('supplier_priced','selling_build') THEN
    RAISE EXCEPTION 'Line choices are made after the supplier has priced and before review. | تُضبط اختيارات البنود بعد تسعير المورد وقبل المراجعة.' USING ERRCODE = 'P0001';
  END IF;
  IF selling_keys AND f.state <> 'selling_build' THEN
    RAISE EXCEPTION 'Margins are set in the selling build. | تُضبط الهوامش في مرحلة بناء سعر البيع.' USING ERRCODE = 'P0001';
  END IF;
  IF selling_keys AND NOT is_gm AND f.lane = 'express' THEN
    RAISE EXCEPTION 'In the automatic lane only the GM sets margins. | في المسار الآلي الهوامش للمدير العام وحده.' USING ERRCODE = '42501';
  END IF;
  IF selling_keys AND NOT is_gm THEN
    -- The floor: finance cannot go below it (the GM can, with a justification when proposing).
    floor_pct := public.current_margin_floor();
    IF jsonb_typeof(_choice->'margin_pct') = 'number' AND floor_pct IS NOT NULL
       AND (_choice->>'margin_pct')::numeric < floor_pct THEN
      RAISE EXCEPTION 'A margin below the floor (%) is the GM''s to set. | الهامش دون الحد الأدنى (%) يضعه المدير العام.', floor_pct, floor_pct
        USING ERRCODE = '23514';
    END IF;
    -- A price the GM typed on this line is not overwritten by finance.
    IF EXISTS (SELECT 1 FROM public.pricing_file_lines x WHERE x.file_id = f.id AND x.boq_line_id = _boq_line_id AND x.selling_price IS NOT NULL) THEN
      RAISE EXCEPTION 'The GM typed a selling price on this line; only the GM changes it. | كتب المدير العام سعر بيع لهذا البند؛ هو وحده يغيّره.' USING ERRCODE = '42501';
    END IF;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.boq_lines bl WHERE bl.id = _boq_line_id AND bl.revision_id = f.boq_revision_id) THEN
    RAISE EXCEPTION 'That line is not in this file''s BOQ. | هذا البند ليس في كميات هذا الملف.' USING ERRCODE = '23514';
  END IF;
  INSERT INTO public.pricing_file_lines (file_id, boq_line_id, updated_by) VALUES (f.id, _boq_line_id, u)
  ON CONFLICT (file_id, boq_line_id) DO NOTHING;
  UPDATE public.pricing_file_lines SET
    use_screen_price = CASE WHEN _choice ? 'use_screen_price' THEN (_choice->>'use_screen_price')::boolean ELSE use_screen_price END,
    install_type     = CASE WHEN _choice ? 'install_type' THEN (nullif(_choice->>'install_type',''))::public.install_type ELSE install_type END,
    margin_pct       = CASE WHEN _choice ? 'margin_pct' THEN (_choice->>'margin_pct')::numeric
                            WHEN _choice ? 'selling_price' AND _choice->>'selling_price' IS NOT NULL THEN NULL
                            ELSE margin_pct END,
    selling_price    = CASE WHEN _choice ? 'selling_price' THEN (_choice->>'selling_price')::numeric
                            WHEN _choice ? 'margin_pct' AND _choice->>'margin_pct' IS NOT NULL THEN NULL
                            ELSE selling_price END,
    updated_by = u, updated_at = now()
   WHERE file_id = f.id AND boq_line_id = _boq_line_id
  RETURNING * INTO l;
  -- No values: platform admins read audit_log and are not cost readers.
  INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after_value)
  VALUES (u, 'user', 'pricing_file.line_set', 'opportunity', f.opportunity_id,
          jsonb_build_object('file_id', f.id, 'boq_line_id', _boq_line_id,
                             'keys', (SELECT jsonb_agg(x ORDER BY x) FROM jsonb_object_keys(_choice) x)));
  RETURN jsonb_build_object('file_id', l.file_id, 'boq_line_id', l.boq_line_id,
                            'use_screen_price', l.use_screen_price, 'install_type', l.install_type,
                            'margin_pct', l.margin_pct, 'selling_price', l.selling_price,
                            'updated_by', l.updated_by, 'updated_at', l.updated_at);
END $$;

CREATE OR REPLACE FUNCTION public.pricing_file_set_inputs(_file_id uuid, _inputs jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); f public.pricing_files; i public.pricing_file_inputs;
        k text; was_cinema boolean; is_gm boolean; floor_pct numeric;
BEGIN
  IF NOT coalesce(public.is_pricer(u) OR public.can_approve_final_price(u), false) THEN
    RAISE EXCEPTION 'Not allowed. | غير مسموح.' USING ERRCODE = '42501';
  END IF;
  -- Final review, 2026-11-08: the inputs are cost (RLS shows them to cost readers
  -- only) and the call returns them, so a GM delegate who cannot read cost may
  -- not set them either. Pricers always read cost.
  IF NOT coalesce(public.can_read_commercial_cost(u), false) THEN
    RAISE EXCEPTION 'Pricing inputs need cost access. | مُدخلات التسعير تحتاج صلاحية رؤية التكلفة.' USING ERRCODE = '42501';
  END IF;
  IF _inputs IS NULL OR jsonb_typeof(_inputs) <> 'object' THEN
    RAISE EXCEPTION 'Pricing inputs are an object. | مُدخلات التسعير كائن.' USING ERRCODE = '23514';
  END IF;
  FOR k IN SELECT jsonb_object_keys(_inputs) LOOP
    IF k NOT IN ('is_cinema','containers','delivery','clearing','overhead_pct','default_margin_pct') THEN
      RAISE EXCEPTION 'Unknown pricing input %. | مُدخل تسعير غير معروف: %.', k, k USING ERRCODE = '23514';
    END IF;
  END LOOP;
  -- The file's margin: the GM's, and finance's too since 2026-12-17 (Mo), under the floor.
  is_gm := coalesce(public.can_approve_final_price(u), false);
  IF _inputs ? 'default_margin_pct' AND NOT is_gm AND NOT coalesce(public.can_set_pricing_margins(u), false) THEN
    RAISE EXCEPTION 'Only the GM or finance set the margin. | الهامش يضعه المدير العام أو المالية.' USING ERRCODE = '42501';
  END IF;
  IF (_inputs ? 'is_cinema' AND jsonb_typeof(_inputs->'is_cinema') <> 'boolean')
     OR (_inputs ? 'clearing' AND jsonb_typeof(_inputs->'clearing') <> 'boolean')
     OR (_inputs ? 'containers' AND jsonb_typeof(_inputs->'containers') <> 'number')
     OR (_inputs ? 'overhead_pct' AND jsonb_typeof(_inputs->'overhead_pct') <> 'number')
     OR (_inputs ? 'default_margin_pct' AND jsonb_typeof(_inputs->'default_margin_pct') NOT IN ('number','null'))
     OR (_inputs ? 'delivery' AND coalesce(_inputs->>'delivery','') NOT IN ('none','jeddah','riyadh')) THEN
    RAISE EXCEPTION 'A pricing input has the wrong type. | نوع أحد مُدخلات التسعير غير صحيح.' USING ERRCODE = '23514';
  END IF;
  -- Ranges as the table's columns allow them, so a bad number is 23514, not a numeric overflow.
  IF (_inputs ? 'containers' AND ((_inputs->>'containers')::numeric < 0 OR (_inputs->>'containers')::numeric >= 1000000))
     OR (_inputs ? 'overhead_pct' AND ((_inputs->>'overhead_pct')::numeric < 0 OR (_inputs->>'overhead_pct')::numeric >= 100))
     OR (_inputs ? 'default_margin_pct' AND jsonb_typeof(_inputs->'default_margin_pct') = 'number'
         AND ((_inputs->>'default_margin_pct')::numeric <= -100 OR (_inputs->>'default_margin_pct')::numeric >= 100)) THEN
    RAISE EXCEPTION 'A pricing input is out of range. | أحد مُدخلات التسعير خارج النطاق.' USING ERRCODE = '23514';
  END IF;
  SELECT * INTO f FROM public.pricing_files WHERE id = _file_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unknown pricing file. | ملف التسعير غير موجود.' USING ERRCODE = '23514';
  END IF;
  IF f.state::text NOT IN ('boq_frozen','at_supplier','supplier_priced','selling_build') THEN
    RAISE EXCEPTION 'Pricing inputs are set after the BOQ is frozen and before the price goes to review. | تُضبط مُدخلات التسعير بعد تجميد الكميات وقبل إرسال السعر للمراجعة.'
      USING ERRCODE = 'P0001';
  END IF;
  IF _inputs ? 'default_margin_pct' AND f.state <> 'selling_build' THEN
    RAISE EXCEPTION 'The margin is set in the selling build. | يُضبط الهامش في مرحلة بناء سعر البيع.' USING ERRCODE = 'P0001';
  END IF;
  IF _inputs ? 'default_margin_pct' AND NOT is_gm AND f.lane = 'express' THEN
    RAISE EXCEPTION 'In the automatic lane only the GM sets margins. | في المسار الآلي الهوامش للمدير العام وحده.' USING ERRCODE = '42501';
  END IF;
  IF _inputs ? 'default_margin_pct' AND NOT is_gm THEN
    floor_pct := public.current_margin_floor();
    IF jsonb_typeof(_inputs->'default_margin_pct') = 'number' AND floor_pct IS NOT NULL
       AND (_inputs->>'default_margin_pct')::numeric < floor_pct THEN
      RAISE EXCEPTION 'A margin below the floor (%) is the GM''s to set. | الهامش دون الحد الأدنى (%) يضعه المدير العام.', floor_pct, floor_pct
        USING ERRCODE = '23514';
    END IF;
  END IF;
  INSERT INTO public.pricing_file_inputs (file_id, updated_by) VALUES (f.id, u) ON CONFLICT (file_id) DO NOTHING;
  SELECT x.is_cinema INTO was_cinema FROM public.pricing_file_inputs x WHERE x.file_id = f.id FOR UPDATE;
  UPDATE public.pricing_file_inputs SET
    is_cinema          = CASE WHEN _inputs ? 'is_cinema' THEN (_inputs->>'is_cinema')::boolean ELSE is_cinema END,
    containers         = CASE WHEN _inputs ? 'containers' THEN (_inputs->>'containers')::numeric ELSE containers END,
    delivery           = CASE WHEN _inputs ? 'delivery' THEN _inputs->>'delivery' ELSE delivery END,
    clearing           = CASE WHEN _inputs ? 'clearing' THEN (_inputs->>'clearing')::boolean ELSE clearing END,
    overhead_pct       = CASE WHEN _inputs ? 'overhead_pct' THEN (_inputs->>'overhead_pct')::numeric ELSE overhead_pct END,
    default_margin_pct = CASE WHEN _inputs ? 'default_margin_pct' THEN (_inputs->>'default_margin_pct')::numeric ELSE default_margin_pct END,
    updated_by = u, updated_at = now()
   WHERE file_id = f.id RETURNING * INTO i;
  INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after_value)
  VALUES (u, 'user', 'pricing_file.inputs_set', 'opportunity', f.opportunity_id,
          jsonb_build_object('file_id', f.id,
                             'keys', (SELECT jsonb_agg(x ORDER BY x) FROM jsonb_object_keys(_inputs) x)));
  -- A file with no BOQ revision yet has nothing to suggest against.
  IF i.is_cinema IS DISTINCT FROM was_cinema AND f.boq_revision_id IS NOT NULL THEN
    PERFORM public.pricing_suggest_extras(f.id);
  END IF;
  RETURN to_jsonb(i);
END $$;

REVOKE ALL ON FUNCTION public.pricing_file_set_line(uuid, uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pricing_file_set_line(uuid, uuid, jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.pricing_file_set_inputs(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pricing_file_set_inputs(uuid, jsonb) TO authenticated;
