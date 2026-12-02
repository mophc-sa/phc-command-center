-- =============================================================================
-- Marie, 2026-12-02 — BD dashboard "Received Contracts": each awarded deal gets
-- a contract status (Open / Close) and one progress note from a fixed list.
-- The two are independent (a closed contract can still be pending its advance
-- payment). Set through set_contract_tracking so only pipeline operators
-- (executives, sales manager, BD, sales ops) can change them, with an audit row.
-- =============================================================================
ALTER TABLE public.opportunities
  ADD COLUMN IF NOT EXISTS contract_status text
    CHECK (contract_status IS NULL OR contract_status IN ('open', 'close')),
  ADD COLUMN IF NOT EXISTS contract_note text
    CHECK (contract_note IS NULL OR contract_note IN (
      'pending_contract_signature', 'engineering_stage', 'fabrication_stage',
      'installation_stage', 'pending_advance_payment', 'project_on_hold'));

COMMENT ON COLUMN public.opportunities.contract_status IS 'BD dashboard: Open / Close for an awarded contract (Marie, 2026-12-02).';
COMMENT ON COLUMN public.opportunities.contract_note IS 'BD dashboard: where an awarded contract stands, one of six fixed notes.';

-- _field is 'status' or 'note'; _value NULL clears it.
CREATE OR REPLACE FUNCTION public.set_contract_tracking(_opportunity_id uuid, _field text, _value text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _before text;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_pipeline_operator(auth.uid()) THEN
    RAISE EXCEPTION 'Only the sales team managers, BD and sales ops can change a contract''s status or note'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _field = 'status' THEN
    SELECT contract_status INTO _before FROM public.opportunities WHERE id = _opportunity_id;
    UPDATE public.opportunities SET contract_status = _value WHERE id = _opportunity_id;
  ELSIF _field = 'note' THEN
    SELECT contract_note INTO _before FROM public.opportunities WHERE id = _opportunity_id;
    UPDATE public.opportunities SET contract_note = _value WHERE id = _opportunity_id;
  ELSE
    RAISE EXCEPTION 'Unknown field %', _field USING ERRCODE = 'invalid_parameter_value';
  END IF;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Opportunity not found' USING ERRCODE = 'no_data_found';
  END IF;
  INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, before_value, after_value)
  VALUES (auth.uid(), CASE WHEN auth.uid() IS NULL THEN 'system' ELSE 'user' END,
          'opportunity.contract_tracking_changed', 'opportunity', _opportunity_id,
          jsonb_build_object(_field, _before), jsonb_build_object(_field, _value));
END $$;

REVOKE EXECUTE ON FUNCTION public.set_contract_tracking(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_contract_tracking(uuid, text, text) TO authenticated;
