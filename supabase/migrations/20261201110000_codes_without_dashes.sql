-- =============================================================================
-- Mo, 2026-12-01: project codes without dashes — OM260796, not OM-26-0796 — so
-- a code is one word to search and to type in a subject line.
--
-- 1. The three generators (intake, RFQ, deal) write <rep><YY><NNNN>.
-- 2. An RFQ converted from an intake inherits the intake's code whatever its
--    shape (it required the dashed form, so a typed code like AB25089 never
--    reached the RFQ or the deal).
-- 3. Existing generated codes (<rep>-YY-NNNN) lose their dashes: 10 intakes,
--    9 RFQs, 809 deals. A row whose new code is already taken keeps its old one.
-- =============================================================================

-- 1a. Intake: the typed code first (20261201100000), else the generated one.
CREATE OR REPLACE FUNCTION public.generate_inbox_project_number()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _code text;
  _ref text := upper(regexp_replace(btrim(coalesce(NEW.internal_rfq_reference, '')), '\s+', '', 'g'));
  _candidate text;
  _n int := 1;
BEGIN
  IF NEW.project_number IS NULL THEN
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
      NEW.project_number := COALESCE(_code, '') || to_char(now(), 'YY') ||
        lpad(nextval('public.rfq_number_seq')::text, 4, '0');
    END IF;
  END IF;
  RETURN NEW;
END $$;

-- 1b + 2. RFQ.
CREATE OR REPLACE FUNCTION public.generate_rfq_number()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _old_number text := CASE WHEN TG_OP = 'UPDATE' THEN OLD.rfq_number ELSE NULL END;
  _code       text;
  _uid        uuid := auth.uid();
  _inherited  text;
BEGIN
  IF NEW.rfq_number IS NOT NULL
     AND NEW.rfq_number IS DISTINCT FROM _old_number
     AND _uid IS NOT NULL
     AND NOT public.can_edit_rfq_number(_uid) THEN
    NEW.rfq_number := _old_number;
  END IF;
  IF NEW.rfq_number IS NULL AND TG_OP = 'INSERT' AND NEW.source_inbox_id IS NOT NULL THEN
    SELECT i.project_number INTO _inherited
      FROM public.inbox_items i
     WHERE i.id = NEW.source_inbox_id
       AND i.project_number IS NOT NULL
       AND i.status NOT IN ('converted', 'archived', 'marked_duplicate')
       AND (_uid IS NULL
            OR i.created_by = _uid
            OR i.assigned_owner_id = _uid
            OR public.is_pipeline_operator(_uid))
       AND NOT EXISTS (SELECT 1 FROM public.rfqs r WHERE r.rfq_number = i.project_number);
    NEW.rfq_number := _inherited;
  END IF;
  IF NEW.rfq_number IS NULL AND TG_OP = 'INSERT' AND NEW.opportunity_id IS NOT NULL THEN
    SELECT o.project_code INTO _inherited
      FROM public.opportunities o
     WHERE o.id = NEW.opportunity_id
       AND o.project_code IS NOT NULL
       AND (_uid IS NULL
            OR o.owner_id = _uid
            OR o.created_by = _uid
            OR public.is_pipeline_operator(_uid))
       AND NOT EXISTS (SELECT 1 FROM public.rfqs r WHERE r.rfq_number = o.project_code);
    NEW.rfq_number := _inherited;
  END IF;
  IF NEW.rfq_number IS NULL THEN
    _code := public.sales_code_for(COALESCE(NEW.sales_owner_id, NEW.created_by, _uid));
    NEW.rfq_number := COALESCE(_code, '') || to_char(now(), 'YY') ||
      lpad(nextval('public.rfq_number_seq')::text, 4, '0');
  ELSIF NEW.rfq_number IS DISTINCT FROM _old_number AND _uid IS NOT NULL
        AND NEW.rfq_number IS DISTINCT FROM _inherited THEN
    INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, before_value, after_value)
    VALUES (_uid, 'user', 'rfq.number_overridden', 'rfq', NEW.id,
            to_jsonb(_old_number), to_jsonb(NEW.rfq_number));
  END IF;
  RETURN NEW;
END $$;

-- 1c. Deal.
CREATE OR REPLACE FUNCTION public.generate_opportunity_project_code()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _old  text := CASE WHEN TG_OP = 'UPDATE' THEN OLD.project_code ELSE NULL END;
  _uid  uuid := auth.uid();
  _code text;
  _from_rfq boolean := EXISTS (SELECT 1 FROM public.rfqs r
                                WHERE r.opportunity_id = NEW.id AND r.rfq_number = NEW.project_code);
BEGIN
  IF NEW.project_code IS DISTINCT FROM _old
     AND _uid IS NOT NULL
     AND NOT _from_rfq
     AND NOT public.can_edit_rfq_number(_uid) THEN
    NEW.project_code := _old;
  END IF;
  IF NEW.project_code IS NULL
     AND NEW.owner_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.rfqs r
                      WHERE r.opportunity_id = NEW.id AND r.rfq_number IS NOT NULL) THEN
    _code := public.sales_code_for(NEW.owner_id);
    NEW.project_code := COALESCE(_code, '') || to_char(now(), 'YY') ||
      lpad(nextval('public.rfq_number_seq')::text, 4, '0');
  ELSIF NEW.project_code IS DISTINCT FROM _old
        AND _uid IS NOT NULL
        AND NOT _from_rfq THEN
    INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, before_value, after_value)
    VALUES (_uid, 'user', 'opportunity.project_code_overridden', 'opportunity', NEW.id,
            to_jsonb(_old), to_jsonb(NEW.project_code));
  END IF;
  RETURN NEW;
END $$;

-- 3. Existing generated codes lose their dashes (RFQs first: the deal follows its RFQ).
UPDATE public.rfqs r SET rfq_number = replace(r.rfq_number, '-', '')
 WHERE r.rfq_number ~ '^[A-Z]{2,3}-[0-9]{2}-[0-9]{4,}$'
   AND NOT EXISTS (SELECT 1 FROM public.rfqs x WHERE x.rfq_number = replace(r.rfq_number, '-', ''));
UPDATE public.opportunities o SET project_code = replace(o.project_code, '-', '')
 WHERE o.project_code ~ '^[A-Z]{2,3}-[0-9]{2}-[0-9]{4,}$'
   AND NOT EXISTS (SELECT 1 FROM public.opportunities x WHERE x.project_code = replace(o.project_code, '-', ''));
UPDATE public.inbox_items i SET project_number = replace(i.project_number, '-', '')
 WHERE i.project_number ~ '^[A-Z]{2,3}-[0-9]{2}-[0-9]{4,}$'
   AND NOT EXISTS (SELECT 1 FROM public.inbox_items x WHERE x.project_number = replace(i.project_number, '-', ''));
