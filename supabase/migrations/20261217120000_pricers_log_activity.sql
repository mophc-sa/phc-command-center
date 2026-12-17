-- "Log activity" on the opportunity page failed for estimation and finance with an RLS
-- error: the INSERT policy admitted is_sales_contributor only (20260711160000), and that
-- list has neither estimation_manager nor finance_manager. They price the deal and talk
-- to the client's QS about it, so they must be able to log it.
--
-- Widened only for pricers (is_pricer), and only onto a record they can already read:
-- can_read_activity is the same predicate the SELECT policy uses. Owner and creator are
-- passed as NULL on purpose, so the "your own row" shortcut cannot let a pricer log an
-- activity that hangs off nothing or off a deal they cannot see. viewer, supplier and
-- every other role stay refused.
DROP POLICY IF EXISTS "Activities insertable by sales team" ON public.activities;
DROP POLICY IF EXISTS "Activities insertable by sales team and pricers" ON public.activities;
CREATE POLICY "Activities insertable by sales team and pricers" ON public.activities FOR INSERT TO authenticated
  WITH CHECK (
    public.is_sales_contributor(auth.uid())
    OR (public.is_pricer(auth.uid())
        AND public.can_read_activity(related_opportunity_id, company_id, related_rfq_id, related_tender_id,
                                     NULL, NULL, auth.uid()))
  );
