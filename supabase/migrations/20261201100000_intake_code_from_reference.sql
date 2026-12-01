-- =============================================================================
-- Mo, 2026-12-01: when a new intake carries the project code in "Internal RFQ
-- reference" (e.g. AB25089), that code becomes the intake's project number —
-- and through it the RFQ number and the deal's code — instead of a generated
-- one. A code already used gets -2, -3 … (the same project quoted to another
-- contractor). Anything that is not a full code ("FA", blank) keeps the
-- generated <rep>-YY-NNNN.
-- =============================================================================
CREATE OR REPLACE FUNCTION public.generate_inbox_project_number()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _code text;
  _ref text := upper(regexp_replace(btrim(coalesce(NEW.internal_rfq_reference, '')), '\s+', '', 'g'));
  _candidate text;
  _n int := 1;
BEGIN
  IF NEW.project_number IS NULL THEN
    -- A full code: two or three letters, five digits, an optional suffix.
    IF _ref ~ '^[A-Z]{2,3}-?[0-9]{5}([-./][A-Z0-9.]+)*$' THEN
      _candidate := _ref;
      WHILE EXISTS (SELECT 1 FROM public.inbox_items WHERE project_number = _candidate)
         OR EXISTS (SELECT 1 FROM public.rfqs WHERE rfq_number = _candidate)
         OR EXISTS (SELECT 1 FROM public.opportunities WHERE project_code = _candidate) LOOP
        _n := _n + 1;
        _candidate := _ref || '-' || _n;
      END LOOP;
      NEW.project_number := _candidate;
    ELSE
      _code := public.sales_code_for(COALESCE(NEW.created_by, auth.uid()));
      NEW.project_number :=
        COALESCE(_code || '-', '') ||
        to_char(now(), 'YY') || '-' ||
        lpad(nextval('public.rfq_number_seq')::text, 4, '0');
    END IF;
  END IF;
  RETURN NEW;
END $$;
