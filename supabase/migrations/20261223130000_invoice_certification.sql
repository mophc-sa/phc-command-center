-- =============================================================================
-- D5 (Mo, 2026-12-23): the light payment model. Each invoice moves through three
-- amounts: submitted (the invoice), certified (what the client approved) and
-- received (cash, already tracked). No retention or full certificate model; that
-- returns only if the real contracts show retention (docs/finance-d5-contract-questions.md).
-- Additive: nothing existing changes; an uncertified invoice behaves as before.
-- =============================================================================
ALTER TABLE public.contract_invoices
  ADD COLUMN IF NOT EXISTS certified_amount numeric(16,2),
  ADD COLUMN IF NOT EXISTS certified_on date,
  ADD COLUMN IF NOT EXISTS certified_note text,
  ADD COLUMN IF NOT EXISTS certified_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.contract_invoices DROP CONSTRAINT IF EXISTS contract_invoices_certified_ok;
ALTER TABLE public.contract_invoices ADD CONSTRAINT contract_invoices_certified_ok CHECK (
  (certified_amount IS NULL) = (certified_on IS NULL)
  AND (certified_amount IS NULL OR (certified_amount >= 0 AND certified_amount <= total_incl_vat))
  AND (certified_note IS NULL OR char_length(certified_note) <= 1000));

-- Finance records what the client certified (VAT included, like receipts). It can be
-- corrected later; never below what was already received, never above the invoice.
CREATE OR REPLACE FUNCTION public.contract_invoice_certify(_invoice_id uuid, _certified_on date, _amount numeric, _note text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); i public.contract_invoices; got numeric;
BEGIN
  IF NOT public._is_finance_manager(u) THEN RAISE EXCEPTION 'Finance records certification. | تسجيل الاعتماد للمالية.' USING ERRCODE = '42501'; END IF;
  SELECT * INTO i FROM public.contract_invoices WHERE id = _invoice_id FOR UPDATE;
  IF NOT FOUND OR i.voided_at IS NOT NULL THEN RAISE EXCEPTION 'Unknown or voided invoice. | فاتورة غير موجودة أو ملغاة.' USING ERRCODE = 'P0001'; END IF;
  IF _certified_on IS NULL OR _certified_on > current_date OR _certified_on < i.invoice_date THEN
    RAISE EXCEPTION 'The date is between the invoice date and today. | التاريخ بين تاريخ الفاتورة واليوم.' USING ERRCODE = '23514';
  END IF;
  SELECT coalesce(sum(amount), 0) INTO got FROM public.contract_receipts WHERE invoice_id = i.id AND voided_at IS NULL;
  IF _amount IS NULL OR _amount < got OR _amount > i.total_incl_vat THEN
    RAISE EXCEPTION 'The certified amount is between what was received (%) and the invoice total (%). | المبلغ المعتمد بين المستلم (%) وإجمالي الفاتورة (%).',
      got, i.total_incl_vat, got, i.total_incl_vat USING ERRCODE = '23514';
  END IF;
  PERFORM set_config('contract.terms', i.contract_id::text, true);
  UPDATE public.contract_invoices SET certified_amount = round(_amount, 2), certified_on = _certified_on,
         certified_note = nullif(btrim(_note), ''), certified_by = u WHERE id = i.id;
  PERFORM set_config('contract.terms', '', true);
  INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, before_value, after_value)
  VALUES (u, 'user', 'contract_invoice.certified', 'contract', i.contract_id,
          jsonb_build_object('certified_amount', i.certified_amount),
          jsonb_build_object('invoice_id', i.id, 'certified_amount', round(_amount, 2)));
  RETURN jsonb_build_object('id', i.id, 'certified_amount', round(_amount, 2));
END $$;
REVOKE ALL ON FUNCTION public.contract_invoice_certify(uuid, date, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.contract_invoice_certify(uuid, date, numeric, text) TO authenticated;

-- Per contract: the three amounts side by side. awaiting = invoiced, client has not
-- certified yet; cut = certified below the invoice (deductions or disputes);
-- to_collect = certified and not yet received.
CREATE OR REPLACE VIEW public.contract_certification_summary WITH (security_invoker = true) AS
SELECT i.contract_id,
       sum(i.total_incl_vat)::numeric(16,2) AS submitted,
       coalesce(sum(i.certified_amount), 0)::numeric(16,2) AS certified,
       coalesce(sum(r.received), 0)::numeric(16,2) AS received,
       coalesce(sum(i.total_incl_vat) FILTER (WHERE i.certified_amount IS NULL), 0)::numeric(16,2) AS awaiting_certification,
       coalesce(sum(i.total_incl_vat - i.certified_amount) FILTER (WHERE i.certified_amount IS NOT NULL), 0)::numeric(16,2) AS cut,
       coalesce(sum(i.certified_amount - coalesce(r.received, 0)) FILTER (WHERE i.certified_amount IS NOT NULL), 0)::numeric(16,2) AS to_collect
  FROM public.contract_invoices i
  LEFT JOIN LATERAL (SELECT sum(x.amount) AS received FROM public.contract_receipts x
                      WHERE x.invoice_id = i.id AND x.voided_at IS NULL) r ON TRUE
 WHERE i.voided_at IS NULL
 GROUP BY i.contract_id;
GRANT SELECT ON public.contract_certification_summary TO authenticated;
