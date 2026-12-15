-- Marie, 2026-12-15: an RFQ she approves reaches Zayed's queue with no date and
-- no signal. Two gaps in the existing chain, closed here; nothing new is built.
--
-- 1. pricing_files.due_at existed since 20261103100000 but nothing wrote it, so
--    /pricing's Due column and isOverdue() never fired (9 of 9 production files
--    had no date on 2026-12-15). It now follows the RFQ's response_due_date:
--    set when the file opens, kept in step when the RFQ's date is changed, and
--    backfilled for open files.
-- 2. Opening a file emitted no notification: _pricing_notify_event() starts at
--    price_review. Estimation now gets a bell when a file is received. A
--    separate trigger, so the existing notify function is not copied again.

-- ---- 1. due_at follows the RFQ deadline -----------------------------------
CREATE OR REPLACE FUNCTION public._pricing_file_due_from_rfq()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.due_at IS NULL AND NEW.rfq_id IS NOT NULL THEN
    SELECT r.response_due_date INTO NEW.due_at FROM public.rfqs r WHERE r.id = NEW.rfq_id;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public._pricing_file_due_from_rfq() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS pricing_files_due_from_rfq ON public.pricing_files;
CREATE TRIGGER pricing_files_due_from_rfq BEFORE INSERT OR UPDATE OF rfq_id ON public.pricing_files
  FOR EACH ROW EXECUTE FUNCTION public._pricing_file_due_from_rfq();

-- A date someone set on the file by hand (no writer today) is not overwritten:
-- only a due_at that still equals the RFQ's old date moves with it.
CREATE OR REPLACE FUNCTION public._rfq_due_to_pricing_file()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.pricing_files
     SET due_at = NEW.response_due_date
   WHERE rfq_id = NEW.id AND state <> 'closed'
     AND due_at IS NOT DISTINCT FROM OLD.response_due_date;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public._rfq_due_to_pricing_file() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS rfqs_due_to_pricing_file ON public.rfqs;
CREATE TRIGGER rfqs_due_to_pricing_file AFTER UPDATE OF response_due_date ON public.rfqs
  FOR EACH ROW WHEN (NEW.response_due_date IS DISTINCT FROM OLD.response_due_date)
  EXECUTE FUNCTION public._rfq_due_to_pricing_file();

UPDATE public.pricing_files pf
   SET due_at = r.response_due_date
  FROM public.rfqs r
 WHERE pf.rfq_id = r.id AND pf.due_at IS NULL AND pf.state <> 'closed';

-- ---- 2. Estimation hears about a new file ---------------------------------
CREATE OR REPLACE FUNCTION public._pricing_notify_received()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE f public.pricing_files; o record;
BEGIN
  SELECT * INTO f FROM public.pricing_files WHERE id = NEW.file_id;
  SELECT op.id, coalesce(op.project_code, op.project_name, 'Pricing file') AS code
    INTO o FROM public.opportunities op WHERE op.id = f.opportunity_id;
  PERFORM public.emit_notification_to_roles(ARRAY['estimation_manager']::public.app_role[],
    'pricing_received', 'opportunity', o.id, o.code,
    CASE WHEN f.due_at IS NULL
      THEN 'A new RFQ is waiting for pricing. | طلب تسعير جديد بانتظارك.'
      ELSE 'A new RFQ is waiting for pricing, due ' || to_char(f.due_at, 'YYYY-MM-DD')
           || '. | طلب تسعير جديد بانتظارك، موعده ' || to_char(f.due_at, 'YYYY-MM-DD') || '.'
    END,
    'attention', 'pricing_received', 'pricing_received:' || f.id,
    jsonb_build_object('pricing_file_id', f.id));
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public._pricing_notify_received() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS pricing_file_events_notify_received ON public.pricing_file_events;
CREATE TRIGGER pricing_file_events_notify_received AFTER INSERT ON public.pricing_file_events
  FOR EACH ROW WHEN (NEW.from_state IS NULL AND NEW.to_state = 'received')
  EXECUTE FUNCTION public._pricing_notify_received();
