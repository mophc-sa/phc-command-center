-- =============================================================================
-- Finance plan, Phase 0 (D4 + Mo 2026-12-20): a contract signed BEFORE the system
-- can be recorded by finance without a quotation from the system. Mo's decision:
-- Ahmed Zaid (finance_manager) records it AND approves it himself, so this path
-- is one step. Compensating controls: the signed contract file is required, the
-- row is marked origin='legacy', the audit entry says self_approved, and the GM
-- is notified. The normal path (contract_terms_save / _submit / _review, with a
-- second reviewer and a quotation) is unchanged.
-- =============================================================================

ALTER TABLE public.contracts
  ADD COLUMN IF NOT EXISTS origin text NOT NULL DEFAULT 'system' CHECK (origin IN ('system', 'legacy'));
COMMENT ON COLUMN public.contracts.origin IS
  'system: recorded from a quotation sent by the system. legacy: signed before the system, recorded and approved by finance (contract_legacy_record).';

-- The guard (20261112110000) plus origin: only the contract RPCs set or change it.
CREATE OR REPLACE FUNCTION public.contracts_terms_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public._contract_terms_writing(NEW.id) THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' AND (NEW.terms_status IS NOT NULL OR NEW.quotation_revision_id IS NOT NULL
                           OR NEW.consultant_delay_days <> 0 OR NEW.origin <> 'system') THEN
    RAISE EXCEPTION 'Contract terms are recorded from the deal page. | تُسجَّل شروط العقد من صفحة الصفقة.' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'UPDATE' AND (
       NEW.terms_status IS DISTINCT FROM OLD.terms_status
    OR NEW.origin IS DISTINCT FROM OLD.origin
    OR NEW.quotation_revision_id IS DISTINCT FROM OLD.quotation_revision_id
    OR NEW.value_difference_reason IS DISTINCT FROM OLD.value_difference_reason
    OR NEW.signed_on IS DISTINCT FROM OLD.signed_on
    OR NEW.drawings_days IS DISTINCT FROM OLD.drawings_days
    OR NEW.supply_install_days IS DISTINCT FROM OLD.supply_install_days
    OR NEW.handover_days IS DISTINCT FROM OLD.handover_days
    OR NEW.credit_days IS DISTINCT FROM OLD.credit_days
    OR NEW.terms_saved_by IS DISTINCT FROM OLD.terms_saved_by
    OR NEW.submitted_by IS DISTINCT FROM OLD.submitted_by
    OR NEW.submitted_at IS DISTINCT FROM OLD.submitted_at
    OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
    OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
    OR NEW.return_reason IS DISTINCT FROM OLD.return_reason
    OR NEW.document_id IS DISTINCT FROM OLD.document_id
    OR NEW.consultant_delay_days IS DISTINCT FROM OLD.consultant_delay_days
    OR (OLD.terms_status IS NOT NULL AND NEW.contract_value IS DISTINCT FROM OLD.contract_value)) THEN
    RAISE EXCEPTION 'Contract terms change only through the contract card and its review. | شروط العقد تتغير من بطاقة العقد ومراجعتها فقط.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.contract_legacy_record(_opportunity_id uuid, _terms jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); o public.opportunities; cid uuid := gen_random_uuid();
        pays jsonb := coalesce(_terms->'payments', '[]'::jsonb); p jsonb; i int := 0; n int;
        val numeric; signed date; d_days int; s_days int; h_days int; cr_days int; doc uuid;
        total numeric; running numeric := 0; amt numeric; k text; exp date; code text;
BEGIN
  IF NOT public._is_finance_manager(u) THEN
    RAISE EXCEPTION 'Finance records a contract signed before the system. | تسجيل عقد موقّع قبل النظام للمالية.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO o FROM public.opportunities WHERE id = _opportunity_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The deal was not found. | الصفقة غير موجودة.' USING ERRCODE = 'P0002';
  END IF;
  IF EXISTS (SELECT 1 FROM public.contracts WHERE opportunity_id = _opportunity_id AND terms_status IS NOT NULL) THEN
    RAISE EXCEPTION 'This deal already has a contract. | لهذه الصفقة عقد بالفعل.' USING ERRCODE = 'P0001';
  END IF;
  BEGIN
    val := round((_terms->>'value')::numeric, 2);
    signed := (_terms->>'signed_on')::date;
    doc := nullif(_terms->>'document_id', '')::uuid;
    d_days := coalesce((_terms->>'drawings_days')::int, 5);
    s_days := coalesce((_terms->>'supply_install_days')::int, 45);
    h_days := coalesce((_terms->>'handover_days')::int, 10);
    cr_days := coalesce((_terms->>'credit_days')::int, 30);
  EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range OR invalid_datetime_format OR datetime_field_overflow THEN
    RAISE EXCEPTION 'A value, date or number of days is not valid. | قيمة أو تاريخ أو عدد أيام غير صالح.' USING ERRCODE = '23514';
  END;
  IF val IS NULL OR val <= 0 THEN RAISE EXCEPTION 'The contract value must be above zero. | قيمة العقد يجب أن تكون أكبر من صفر.' USING ERRCODE = '23514'; END IF;
  IF signed IS NULL THEN RAISE EXCEPTION 'The signing date is required. | تاريخ التوقيع مطلوب.' USING ERRCODE = '23514'; END IF;
  IF doc IS NULL OR NOT EXISTS (SELECT 1 FROM public.documents WHERE id = doc) THEN
    RAISE EXCEPTION 'Attach the signed contract file. | أرفق ملف العقد الموقّع.' USING ERRCODE = '23514';
  END IF;
  IF least(d_days, s_days, h_days, cr_days) < 0 THEN
    RAISE EXCEPTION 'Days cannot be negative. | لا تكون الأيام سالبة.' USING ERRCODE = '23514';
  END IF;
  IF jsonb_typeof(pays) <> 'array' OR jsonb_array_length(pays) = 0 THEN
    RAISE EXCEPTION 'Add at least one payment. | أضف دفعة واحدة على الأقل.' USING ERRCODE = '23514';
  END IF;
  FOR p IN SELECT * FROM jsonb_array_elements(pays) LOOP
    IF coalesce(p->>'kind', '') NOT IN ('advance','drawings_approval','mir','wir','other') THEN
      RAISE EXCEPTION 'Unknown payment kind. | نوع دفعة غير معروف.' USING ERRCODE = '23514';
    END IF;
    IF (p->>'pct') IS NULL OR (p->>'pct')::numeric <= 0 OR (p->>'pct')::numeric > 100 THEN
      RAISE EXCEPTION 'Each payment is above 0%% and at most 100%%. | كل دفعة أكبر من 0%% ولا تتجاوز 100%%.' USING ERRCODE = '23514';
    END IF;
  END LOOP;
  SELECT sum((x->>'pct')::numeric) INTO total FROM jsonb_array_elements(pays) x;
  IF total <> 100 THEN
    RAISE EXCEPTION 'The payments add up to %%%; they must add up to 100%%. | مجموع الدفعات %%%؛ يجب أن يكون 100%%.', total, total USING ERRCODE = '23514';
  END IF;

  PERFORM set_config('contract.terms', cid::text, true);
  INSERT INTO public.contracts (id, opportunity_id, contract_name, client, contract_value, currency, created_by, origin,
    terms_status, contract_reference_number, signed_on, start_date, end_date, drawings_days, supply_install_days,
    handover_days, credit_days, document_id, terms_saved_by, submitted_by, submitted_at, reviewed_by, reviewed_at)
  VALUES (cid, o.id, o.project_name, o.client, val, 'SAR', u, 'legacy',
    'approved', nullif(btrim(_terms->>'reference'), ''), signed, signed, signed + d_days + s_days + h_days,
    d_days, s_days, h_days, cr_days, doc, u, u, now(), u, now());
  n := jsonb_array_length(pays);
  FOR p IN SELECT * FROM jsonb_array_elements(pays) LOOP
    i := i + 1;
    amt := CASE WHEN i < n THEN round(val * (p->>'pct')::numeric / 100, 2) ELSE val - running END;
    running := running + amt;
    k := p->>'kind';
    exp := CASE WHEN k = 'advance' THEN signed
                WHEN k = 'drawings_approval' THEN signed + d_days
                WHEN k = 'mir' THEN signed + d_days + s_days
                WHEN k = 'wir' THEN signed + d_days + s_days + h_days
                ELSE nullif(p->>'expected_on', '')::date END;
    INSERT INTO public.contract_payments (contract_id, position, kind, label, pct, amount, expected_on)
    VALUES (cid, i, k, nullif(btrim(p->>'label'), ''), (p->>'pct')::numeric, amt, exp);
  END LOOP;
  PERFORM set_config('contract.terms', '', true);

  code := coalesce(o.project_code, o.project_name);
  PERFORM public.emit_notification_to_roles(ARRAY['general_manager']::public.app_role[],
    'contract_review', 'opportunity', o.id, code,
    'Finance recorded and approved a contract signed before the system. | سجّلت المالية واعتمدت عقداً موقّعاً قبل النظام.',
    'info', 'contract_review', 'contract_legacy:' || cid, jsonb_build_object('contract_id', cid));
  INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after_value)
  VALUES (u, 'user', 'contract_terms.legacy_recorded', 'opportunity', o.id,
          jsonb_build_object('contract_id', cid, 'value', val, 'payments', n, 'document_id', doc, 'self_approved', true));
  RETURN cid;
END $$;
REVOKE ALL ON FUNCTION public.contract_legacy_record(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.contract_legacy_record(uuid, jsonb) TO authenticated;
