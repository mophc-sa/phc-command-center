-- The BOQ as a sheet (2026-12-17): a pricer edits a line in place during
-- package review, the way delete already works (one line, same rights, same
-- state, refused when a supplier quote prices the line or the revision is
-- frozen). Only the keys present in _patch change; an empty value clears a
-- nullable column. Quantity and sign type can never be blank.
CREATE OR REPLACE FUNCTION public.pricing_boq_line_update(_file_id uuid, _line_id uuid, _patch jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  u uuid := auth.uid();
  f public.pricing_files;
  k text;
  v text;
  allowed text[] := ARRAY['sign_type','description','dimensions','material','location','quantity','unit',
                          'install_type','width_mm','height_mm','weight_kg','mount_height_m','has_screen','needs_floor_cut'];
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
      needs_floor_cut = CASE WHEN _patch ? 'needs_floor_cut' THEN coalesce((_patch->>'needs_floor_cut')::boolean, false) ELSE l.needs_floor_cut END
    WHERE l.id = _line_id;
  EXCEPTION
    WHEN check_violation OR numeric_value_out_of_range OR invalid_text_representation THEN
      RAISE EXCEPTION 'A value is not valid for its column. | قيمة غير صالحة لهذا العمود.' USING ERRCODE = '23514';
  END;

  INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after_value)
  VALUES (u, 'user', 'pricing_file.boq_line_edited', 'opportunity', f.opportunity_id,
          jsonb_build_object('file_id', f.id, 'line_id', _line_id, 'changed', (SELECT jsonb_agg(x) FROM jsonb_object_keys(_patch) x)));
END $$;
REVOKE ALL ON FUNCTION public.pricing_boq_line_update(uuid, uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pricing_boq_line_update(uuid, uuid, jsonb) TO authenticated;
