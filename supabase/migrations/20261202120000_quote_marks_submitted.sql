-- =============================================================================
-- Marie, 2026-12-02: once any quotation value is recorded, the deal is
-- Submitted (sales_stage 'jih'). A deal still at qualified / RFQ / pricing
-- with a quotation value (on the deal, or a priced quotation row) moves there,
-- with a stage-history row. Later stages are never moved back.
--
-- The trigger is named to run after trg_opportunities_protect_commercial_stage
-- (BEFORE triggers fire in name order), so this system move is not mistaken
-- for a salesperson editing the stage by hand.
-- =============================================================================
CREATE OR REPLACE FUNCTION public.opportunity_quote_marks_submitted()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.sales_stage IN ('qualified', 'rfq_received', 'pricing')
     AND NEW.stage IS DISTINCT FROM 'archived'
     AND (NEW.quotation_value IS NOT NULL
          OR EXISTS (SELECT 1 FROM public.quotations q WHERE q.related_opportunity_id = NEW.id AND q.value IS NOT NULL)) THEN
    INSERT INTO public.stage_transition_history (record_type, record_id, from_stage, to_stage, actor_id, notes)
    VALUES ('opportunity', NEW.id, NEW.sales_stage::text, 'jih', auth.uid(), 'Quotation value recorded: moved to Submitted');
    NEW.sales_stage := 'jih';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_opportunities_submitted_on_quote ON public.opportunities;
CREATE TRIGGER trg_opportunities_submitted_on_quote
  BEFORE INSERT OR UPDATE ON public.opportunities
  FOR EACH ROW EXECUTE FUNCTION public.opportunity_quote_marks_submitted();

-- A priced quotation row (Pricing history) touches its deal so the rule above runs.
CREATE OR REPLACE FUNCTION public.quotation_marks_deal_submitted()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.value IS NOT NULL AND NEW.related_opportunity_id IS NOT NULL THEN
    UPDATE public.opportunities SET updated_at = now()
     WHERE id = NEW.related_opportunity_id
       AND sales_stage IN ('qualified', 'rfq_received', 'pricing')
       AND stage IS DISTINCT FROM 'archived';
  END IF;
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS trg_quotations_mark_deal_submitted ON public.quotations;
CREATE TRIGGER trg_quotations_mark_deal_submitted
  AFTER INSERT OR UPDATE OF value ON public.quotations
  FOR EACH ROW EXECUTE FUNCTION public.quotation_marks_deal_submitted();

-- Existing deals in that state (3 on 2026-12-02).
UPDATE public.opportunities o SET updated_at = now()
 WHERE o.sales_stage IN ('qualified', 'rfq_received', 'pricing') AND o.stage IS DISTINCT FROM 'archived'
   AND (o.quotation_value IS NOT NULL
        OR EXISTS (SELECT 1 FROM public.quotations q WHERE q.related_opportunity_id = o.id AND q.value IS NOT NULL));
