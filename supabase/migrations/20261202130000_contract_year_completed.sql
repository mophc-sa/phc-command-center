-- =============================================================================
-- Marie, 2026-12-02 — Received Contracts: a seventh note, "Project Completed",
-- and a Year Awarded column (2020 onwards), set like the status and note.
-- =============================================================================
ALTER TABLE public.opportunities DROP CONSTRAINT IF EXISTS opportunities_contract_note_check;
ALTER TABLE public.opportunities ADD CONSTRAINT opportunities_contract_note_check
  CHECK (contract_note IS NULL OR contract_note IN (
    'pending_contract_signature', 'engineering_stage', 'fabrication_stage',
    'installation_stage', 'pending_advance_payment', 'project_on_hold', 'project_completed'));

ALTER TABLE public.opportunities
  ADD COLUMN IF NOT EXISTS contract_year_awarded smallint
    CHECK (contract_year_awarded IS NULL OR contract_year_awarded BETWEEN 2020 AND 2100);
COMMENT ON COLUMN public.opportunities.contract_year_awarded IS 'BD dashboard: the year the contract was awarded, picked by BD (Marie, 2026-12-02).';

CREATE OR REPLACE FUNCTION public.set_contract_tracking(_opportunity_id uuid, _field text, _value text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _before text;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_pipeline_operator(auth.uid()) THEN
    RAISE EXCEPTION 'Only the sales team managers, BD and sales ops can change a contract''s status, note or year'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _field = 'status' THEN
    SELECT contract_status INTO _before FROM public.opportunities WHERE id = _opportunity_id;
    UPDATE public.opportunities SET contract_status = _value WHERE id = _opportunity_id;
  ELSIF _field = 'note' THEN
    SELECT contract_note INTO _before FROM public.opportunities WHERE id = _opportunity_id;
    UPDATE public.opportunities SET contract_note = _value WHERE id = _opportunity_id;
  ELSIF _field = 'year' THEN
    SELECT contract_year_awarded::text INTO _before FROM public.opportunities WHERE id = _opportunity_id;
    UPDATE public.opportunities SET contract_year_awarded = _value::smallint WHERE id = _opportunity_id;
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
