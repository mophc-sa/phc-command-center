-- =============================================================================
-- Supplier link, slice 1 (design: docs/superpowers/specs/2026-12-20-supplier-emailed-link-design.md).
--
-- A supplier opens an emailed link and types the code from the same email. No
-- auth.users row, no role, no table access: the link functions are granted to
-- service_role ONLY and run behind the Edge Function (slice 2). Staff (pricers)
-- issue and revoke links.
--
-- To reuse the portal's rules without copying them twice, the bodies of
-- supplier_portal_submit and supplier_portal_invitation moved verbatim into
-- _supplier_submit_core / _supplier_invitation_read (identity passed in instead
-- of read from auth.uid()); the public functions are now thin wrappers with the
-- same signature, checks and grants. Existing supplier suites must pass unchanged.
-- =============================================================================

CREATE OR REPLACE FUNCTION public._supplier_submit_core(_invitation_id uuid, u uuid, v uuid, _lines jsonb, _terms jsonb, _confirm_lang text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE inv public.supplier_invitations; f public.pricing_files; old_q public.supplier_quotes; q public.supplier_quotes;
        today date := public._pricing_today(); vday date; lead integer; pay text; bad_ord bigint;
        open_count integer; conf text; files jsonb; price_id uuid;
BEGIN
  IF v IS NULL THEN
    RAISE EXCEPTION 'Sign in to the supplier portal with two-step verification. | سجّل الدخول لبوابة المورد بالتحقق بخطوتين.' USING ERRCODE = '42501';
  END IF;
  conf := public.supplier_portal_confirmation(_confirm_lang);
  IF conf IS NULL THEN
    RAISE EXCEPTION 'Confirm that your prices are based only on the attached files. | أكّد أن أسعارك مبنية فقط على الملفات المرفقة.' USING ERRCODE = '23514';
  END IF;
  IF _lines IS NULL OR jsonb_typeof(_lines) <> 'array' OR jsonb_array_length(_lines) = 0 OR jsonb_array_length(_lines) > 2000
     OR _terms IS NULL OR jsonb_typeof(_terms) <> 'object' THEN
    RAISE EXCEPTION 'Send the lines and the terms. | أرسل البنود والشروط.' USING ERRCODE = '23514';
  END IF;
  -- Terms: all three are required from the portal.
  IF coalesce(_terms->>'lead_time_days', '') !~ '^[0-9]{1,4}$'
     OR jsonb_typeof(_terms->'payment_terms') IS DISTINCT FROM 'string'
     OR char_length(btrim(_terms->>'payment_terms')) NOT BETWEEN 1 AND 500
     OR coalesce(_terms->>'valid_until', '') !~ '^\d{4}-\d{2}-\d{2}$' THEN
    RAISE EXCEPTION 'Give the lead time in whole days (up to 9999), the payment terms (up to 500 characters) and the valid-until date. | أدخل مدة التوريد بالأيام الكاملة (حتى 9999) وشروط الدفع (حتى 500 حرف) وتاريخ صلاحية العرض.'
      USING ERRCODE = '23514';
  END IF;
  BEGIN
    vday := (_terms->>'valid_until')::date;
  EXCEPTION WHEN others THEN
    RAISE EXCEPTION 'The valid-until date does not exist. | تاريخ الصلاحية غير موجود.' USING ERRCODE = '23514';
  END;
  IF vday < today THEN
    RAISE EXCEPTION 'The valid-until date is today or later. | تاريخ الصلاحية اليوم أو بعده.' USING ERRCODE = '23514';
  END IF;
  lead := (_terms->>'lead_time_days')::integer;
  pay := btrim(_terms->>'payment_terms');
  SELECT x.ord INTO bad_ord FROM jsonb_array_elements(_lines) WITH ORDINALITY AS x(v, ord)
   WHERE jsonb_typeof(x.v) <> 'object'
      OR coalesce(x.v->>'line_id','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      OR (x.v ? 'unit_cost' AND jsonb_typeof(x.v->'unit_cost') NOT IN ('number','string','null'))
      OR (x.v ? 'unit_cost_with_screen' AND jsonb_typeof(x.v->'unit_cost_with_screen') NOT IN ('number','string','null'))
      OR NOT public._pricing_supplier_num_ok(nullif(x.v->>'unit_cost',''), 12, 2)
      OR NOT public._pricing_supplier_num_ok(nullif(x.v->>'unit_cost_with_screen',''), 12, 2)
      OR (x.v ? 'spec_difference' AND jsonb_typeof(x.v->'spec_difference') NOT IN ('string','null'))
      OR char_length(coalesce(x.v->>'spec_difference','')) > 500
   ORDER BY x.ord LIMIT 1;
  IF bad_ord IS NOT NULL THEN
    RAISE EXCEPTION 'Line % is not valid: prices are numbers below 1,000,000,000,000 and the note is up to 500 characters. | السطر % غير صالح: الأسعار أرقام أقل من 1,000,000,000,000 والملاحظة حتى 500 حرف.', bad_ord, bad_ord
      USING ERRCODE = '23514';
  END IF;
  IF (SELECT count(DISTINCT x.v->>'line_id') FROM jsonb_array_elements(_lines) x(v)) <> jsonb_array_length(_lines) THEN
    RAISE EXCEPTION 'A line appears twice. | بند مكرر.' USING ERRCODE = '23514';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(_lines) x(v) WHERE nullif(x.v->>'unit_cost','') IS NOT NULL) THEN
    RAISE EXCEPTION 'Price at least one line. | سعّر بنداً واحداً على الأقل.' USING ERRCODE = '23514';
  END IF;

  -- Lock order: estimation -> price -> file -> request. This RPC touches no
  -- estimation; a file that carries a price (it came back from review) locks that
  -- price before the file, as pricing_file_move does.
  SELECT * INTO inv FROM public.supplier_invitations i WHERE i.id = _invitation_id AND i.vendor_id = v AND i.status <> 'cancelled';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This request is not available. | هذا الطلب غير متاح.' USING ERRCODE = '42501';
  END IF;
  SELECT pf.internal_price_id INTO price_id FROM public.pricing_files pf WHERE pf.id = inv.file_id;
  IF price_id IS NOT NULL THEN
    PERFORM 1 FROM public.internal_prices ip WHERE ip.id = price_id FOR UPDATE;
  END IF;
  SELECT * INTO f FROM public.pricing_files WHERE id = inv.file_id FOR UPDATE;
  IF f.internal_price_id IS DISTINCT FROM price_id THEN
    RAISE EXCEPTION 'The pricing file changed while it was being submitted; try again. | تغيّر ملف التسعير أثناء الإرسال؛ أعد المحاولة.';
  END IF;
  SELECT * INTO inv FROM public.supplier_invitations WHERE id = inv.id FOR UPDATE;
  IF NOT public._supplier_invitation_editable(inv) THEN
    RAISE EXCEPTION 'This request is closed; it can no longer be changed. | هذا الطلب مغلق ولا يمكن تغييره.' USING ERRCODE = 'P0001';
  END IF;
  -- The payload names exactly the lines this round may change.
  SELECT count(*) INTO open_count FROM public.supplier_invitation_lines il
   WHERE il.invitation_id = inv.id AND il.state IN ('open','reopened');
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(_lines) x(v)
              WHERE NOT EXISTS (SELECT 1 FROM public.supplier_invitation_lines il
                                 WHERE il.id = (x.v->>'line_id')::uuid AND il.invitation_id = inv.id
                                   AND il.state IN ('open','reopened')))
     OR jsonb_array_length(_lines) <> open_count THEN
    RAISE EXCEPTION 'Send every open line of this request, priced or left empty, and no other line. | أرسل كل بند مفتوح في هذا الطلب، مسعّراً أو فارغاً، ولا بند غيره.'
      USING ERRCODE = '23514';
  END IF;

  -- line_cost is numeric(16,2): refuse a price times quantity that would not fit, naming the line.
  SELECT coalesce(bl.line_number, 0) INTO bad_ord FROM jsonb_array_elements(_lines) x(v)
    JOIN public.supplier_invitation_lines il ON il.id = (x.v->>'line_id')::uuid AND il.invitation_id = inv.id
    JOIN public.boq_lines bl ON bl.id = il.boq_line_id
   WHERE nullif(x.v->>'unit_cost','') IS NOT NULL
     AND abs(round(nullif(x.v->>'unit_cost','')::numeric * bl.quantity, 2)) >= 100000000000000
   ORDER BY bl.line_number NULLS LAST LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'Line %: the price times the quantity is too large. | السطر %: السعر × الكمية أكبر من المسموح.', bad_ord, bad_ord
      USING ERRCODE = '23514';
  END IF;

  SELECT coalesce(jsonb_agg(jsonb_build_object('file_id', sf.id, 'document_id', sf.document_id, 'name', sf.display_name,
                                               'checksum', sf.checksum, 'object_version', sf.object_version,
                                               'object_updated_at', sf.object_updated_at) ORDER BY sf.display_name), '[]'::jsonb)
    INTO files FROM public.supplier_invitation_files sf WHERE sf.invitation_id = inv.id;

  -- PR 2's entry exception: this revision only, while its file is at the supplier.
  PERFORM set_config('phc.pricing_supplier_entry', inv.boq_revision_id::text, true);
  SELECT * INTO old_q FROM public.supplier_quotes sq
   WHERE sq.boq_revision_id = inv.boq_revision_id AND sq.vendor_id = v AND sq.is_current FOR UPDATE;
  IF FOUND THEN
    UPDATE public.supplier_quotes
       SET is_current = false,
           status = CASE WHEN status = 'cancelled' THEN status ELSE 'superseded'::public.supplier_quote_status END
     WHERE id = old_q.id;
  END IF;
  INSERT INTO public.supplier_quotes (boq_revision_id, vendor_id, rfq_reference, status, response_received_at, currency,
                                      lead_time_days, payment_terms, valid_until, notes, created_by,
                                      revision_number, supersedes_id, source)
  VALUES (inv.boq_revision_id, v, inv.project_code, 'responses_received', now(), 'SAR',
          lead, pay, vday, 'Submitted through the supplier portal', u,
          coalesce((SELECT max(s.revision_number) + 1 FROM public.supplier_quotes s
                     WHERE s.boq_revision_id = inv.boq_revision_id AND s.vendor_id = v), 1),
          old_q.id, 'portal')
  RETURNING * INTO q;
  -- Every line of the request: this round's values for the open lines, the
  -- previous live values for the locked ones.
  INSERT INTO public.supplier_quote_lines (supplier_quote_id, boq_line_id, unit_cost, unit_cost_with_screen,
                                           alternate_spec, quantity, line_cost)
  SELECT q.id, s.boq_line_id, s.unit_cost, s.with_screen, s.spec, s.quantity, round(s.unit_cost * s.quantity, 2)
    FROM (
      SELECT il.boq_line_id, bl.quantity,
             CASE WHEN p.v IS NOT NULL THEN nullif(p.v->>'unit_cost','')::numeric(14,2) ELSE prev.unit_cost END AS unit_cost,
             CASE WHEN p.v IS NOT NULL THEN nullif(p.v->>'unit_cost_with_screen','')::numeric(14,2) ELSE prev.unit_cost_with_screen END AS with_screen,
             CASE WHEN p.v IS NOT NULL THEN nullif(btrim(coalesce(p.v->>'spec_difference','')), '') ELSE prev.alternate_spec END AS spec
        FROM public.supplier_invitation_lines il
        JOIN public.boq_lines bl ON bl.id = il.boq_line_id
        LEFT JOIN LATERAL (SELECT x.v FROM jsonb_array_elements(_lines) x(v) WHERE (x.v->>'line_id')::uuid = il.id) p ON true
        LEFT JOIN public.supplier_quote_lines prev
               ON prev.supplier_quote_id = old_q.id AND prev.boq_line_id = il.boq_line_id
              AND old_q.status NOT IN ('cancelled','superseded')
       WHERE il.invitation_id = inv.id) s;
  PERFORM set_config('phc.pricing_supplier_entry', '', true);

  UPDATE public.supplier_invitation_lines SET state = 'submitted' WHERE invitation_id = inv.id AND state IN ('open','reopened');
  UPDATE public.supplier_invitations
     SET status = 'submitted', submitted_at = now(), opened_at = coalesce(opened_at, now()), updated_at = now()
   WHERE id = inv.id;
  INSERT INTO public.supplier_invitation_submissions (invitation_id, supplier_quote_id, source, submitted_by,
                                                      confirmation_text, confirmation_lang, confirmed_files, lines)
  VALUES (inv.id, q.id, 'portal', u, conf, _confirm_lang, files, open_count);
  f := public._pricing_file_apply(f, 'supplier_priced', u, NULL);

  -- Kalas (the GM) and Zayed (estimation and finance): the supplier has priced.
  PERFORM public.emit_notification_to_roles(
    ARRAY['general_manager','estimation_manager','finance_manager']::public.app_role[],
    'pricing_supplier_submitted', 'opportunity', f.opportunity_id, inv.project_code,
    'The supplier submitted prices for ' || open_count || ' lines.', 'attention', 'supplier_quote_submitted',
    'supplier_submitted:' || q.id, jsonb_build_object('pricing_file_id', f.id));
  INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after_value)
  VALUES (u, 'user', 'supplier_portal.submitted', 'opportunity', f.opportunity_id,
          jsonb_build_object('file_id', f.id, 'invitation_id', inv.id, 'supplier_quote_id', q.id, 'lines', open_count));
  RETURN jsonb_build_object('lines', open_count);
END $$;
REVOKE ALL ON FUNCTION public._supplier_submit_core(uuid, uuid, uuid, jsonb, jsonb, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.supplier_portal_submit(_invitation_id uuid, _lines jsonb, _terms jsonb, _confirm_lang text)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT public._supplier_submit_core(_invitation_id, auth.uid(), public._supplier_session_vendor(), _lines, _terms, _confirm_lang);
$$;
REVOKE ALL ON FUNCTION public.supplier_portal_submit(uuid, jsonb, jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.supplier_portal_submit(uuid, jsonb, jsonb, text) TO authenticated;

CREATE OR REPLACE FUNCTION public._supplier_invitation_read(inv public.supplier_invitations, actor uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE ed boolean; lv boolean; rd boolean; q public.supplier_quotes;
BEGIN
  ed := public._supplier_invitation_editable(inv);
  lv := public._supplier_invitation_live(inv);
  -- Once submitted, the file moves on (supplier_priced and later). The supplier
  -- keeps reading ITS OWN prices and terms for that revision; the files, the
  -- return message and every edit still need a live request.
  rd := lv OR (inv.status = 'submitted' AND EXISTS (SELECT 1 FROM public.pricing_files f
                                                      WHERE f.id = inv.file_id AND f.boq_revision_id = inv.boq_revision_id));
  IF inv.status = 'sent' AND ed THEN
    UPDATE public.supplier_invitations SET status = 'opened', opened_at = now(), updated_at = now()
     WHERE id = inv.id RETURNING * INTO inv;
    INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, before_value, after_value)
    SELECT actor, 'user', 'supplier_portal.opened', 'opportunity', f.opportunity_id,
           jsonb_build_object('status', 'sent'),
           jsonb_build_object('invitation_id', inv.id, 'file_id', inv.file_id, 'status', 'opened')
      FROM public.pricing_files f WHERE f.id = inv.file_id;
  END IF;
  -- The supplier's own live quote for THIS request: one linked to a submission of
  -- this invitation (the portal's, or PHC's entry on its behalf for it). Never a
  -- pre-freeze Phase 7B quote PHC typed for the same vendor on the same revision.
  SELECT * INTO q FROM public.supplier_quotes sq
   WHERE rd AND sq.boq_revision_id = inv.boq_revision_id AND sq.vendor_id = inv.vendor_id
     AND sq.is_current AND sq.status NOT IN ('cancelled','superseded')
     AND EXISTS (SELECT 1 FROM public.supplier_invitation_submissions s
                  WHERE s.invitation_id = inv.id AND s.supplier_quote_id = sq.id);
  RETURN jsonb_build_object(
    'invitation_id', inv.id,
    'project_code', inv.project_code,
    'reply_by', inv.reply_by,
    'sent_at', inv.sent_at,
    'instructions', inv.instructions,
    'return_message', CASE WHEN inv.status = 'reopened' AND lv THEN inv.return_message END,
    'status', public._supplier_portal_status(inv),
    'editable', ed,
    'terms', jsonb_build_object('lead_time_days', q.lead_time_days, 'payment_terms', q.payment_terms,
                                'valid_until', q.valid_until),
    'lines', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'line_id', il.id, 'line_number', bl.line_number, 'sign_type', bl.sign_type,
               'description', bl.description, 'dimensions', bl.dimensions, 'material', bl.material,
               'mounting', bl.mounting, 'illumination', bl.illumination, 'finish', bl.finish,
               'quantity', bl.quantity, 'unit', bl.unit, 'width_mm', bl.width_mm, 'height_mm', bl.height_mm,
               'has_screen', bl.has_screen, 'state', il.state,
               'editable', ed AND il.state IN ('open','reopened'),
               'unit_cost', ql.unit_cost, 'unit_cost_with_screen', ql.unit_cost_with_screen,
               'spec_difference', ql.alternate_spec)
             ORDER BY bl.line_number NULLS LAST, bl.sort_order NULLS LAST, il.id)
        FROM public.supplier_invitation_lines il
        JOIN public.boq_lines bl ON bl.id = il.boq_line_id
        LEFT JOIN public.supplier_quote_lines ql ON ql.supplier_quote_id = q.id AND ql.boq_line_id = il.boq_line_id
       WHERE rd AND il.invitation_id = inv.id), '[]'::jsonb),
    'files', coalesce((
      SELECT jsonb_agg(jsonb_build_object('file_id', sf.id, 'name', sf.display_name, 'size_bytes', sf.size_bytes,
                                          'mime_type', sf.mime_type) ORDER BY sf.display_name)
        FROM public.supplier_invitation_files sf WHERE lv AND sf.invitation_id = inv.id), '[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public._supplier_invitation_read(public.supplier_invitations, uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.supplier_portal_invitation(_invitation_id uuid)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT public._supplier_invitation_read(public._supplier_invitation_for_session(_invitation_id), auth.uid());
$$;
REVOKE ALL ON FUNCTION public.supplier_portal_invitation(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.supplier_portal_invitation(uuid) TO authenticated;
