-- RFQ pricer step 5: the learning loop.
-- When Zayed approves a file's price, each line's supplier unit cost, Kalas's unit
-- selling price and the historical band shown at that moment are kept. The
-- scoreboard compares them month by month; the promotion rule (spec 2026-12-14)
-- says per sign family whether the band is good enough to pre-fill a rate.
-- These lines are held out from the band by construction: the price book is the
-- 2025-2026 archive, and nothing here is loaded back into it.

CREATE TABLE public.price_book_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  file_id uuid NOT NULL REFERENCES public.pricing_files(id) ON DELETE CASCADE,
  internal_price_id uuid NOT NULL REFERENCES public.internal_prices(id) ON DELETE CASCADE,
  boq_line_id uuid NOT NULL REFERENCES public.boq_lines(id) ON DELETE CASCADE,
  decided_at timestamptz NOT NULL DEFAULT now(),
  sign_type text,
  family text,
  quantity numeric,
  supplier_unit_sar numeric,
  selling_unit_sar numeric,
  tenders integer NOT NULL DEFAULT 0,
  cost_low_sar numeric, cost_mid_sar numeric, cost_high_sar numeric,
  selling_low_sar numeric, selling_mid_sar numeric, selling_high_sar numeric,
  UNIQUE (internal_price_id, boq_line_id)
);
CREATE INDEX price_book_decisions_decided_at_idx ON public.price_book_decisions (decided_at);
CREATE INDEX price_book_decisions_file_idx ON public.price_book_decisions (file_id);
ALTER TABLE public.price_book_decisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.price_book_decisions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.price_book_decisions TO authenticated;
GRANT ALL ON public.price_book_decisions TO service_role;
-- Written only by the capture trigger below; nobody types a decision.
CREATE POLICY price_book_decisions_read ON public.price_book_decisions FOR SELECT TO authenticated
  USING (public.can_read_commercial_cost((SELECT auth.uid())) OR public.is_pricer((SELECT auth.uid())));
CREATE POLICY audit_session_boundary ON public.price_book_decisions AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.has_app_access(auth.uid()))) WITH CHECK ((SELECT public.has_app_access(auth.uid())));

-- Runs as the approver (finance), who reads both the grid and the price book.
-- shortcut: an approval by a user who cannot read cost (or by the service role)
-- captures nothing, because the grid is empty for them; upgrade if approvals ever
-- leave finance.
CREATE OR REPLACE FUNCTION public._price_book_capture_decision()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE f public.pricing_files;
BEGIN
  SELECT * INTO f FROM public.pricing_files WHERE internal_price_id = NEW.id;
  IF NOT FOUND OR f.boq_revision_id IS NULL THEN RETURN NULL; END IF;
  -- The record must never block an approval: a missing FX rate or any other
  -- failure here is a warning, and the approval goes through.
  BEGIN
    INSERT INTO public.price_book_decisions (
      file_id, internal_price_id, boq_line_id, sign_type, family, quantity,
      supplier_unit_sar, selling_unit_sar, tenders,
      cost_low_sar, cost_mid_sar, cost_high_sar, selling_low_sar, selling_mid_sar, selling_high_sar)
    SELECT f.id, NEW.id, g.boq_line_id, g.sign_type, b.family, g.quantity,
           CASE WHEN g.quantity > 0 AND NOT g.currency_mismatch THEN round(g.materials / g.quantity, 2) END,
           CASE WHEN g.quantity > 0 THEN round(pl.built_selling_price / g.quantity, 2) END,
           coalesce(b.tenders, 0),
           b.cost_low_sar, b.cost_mid_sar, b.cost_high_sar, b.selling_low_sar, b.selling_mid_sar, b.selling_high_sar
      FROM public.pricing_selling_grid g
      LEFT JOIN public.pricing_file_lines pl ON pl.file_id = f.id AND pl.boq_line_id = g.boq_line_id
      LEFT JOIN public.price_book_revision_bands(f.boq_revision_id) b ON b.boq_line_id = g.boq_line_id
     WHERE g.file_id = f.id
    ON CONFLICT (internal_price_id, boq_line_id) DO NOTHING;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'price book decision not captured for price %: %', NEW.id, SQLERRM;
  END;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public._price_book_capture_decision() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER internal_prices_zzzz_price_book_capture
  AFTER UPDATE OF status ON public.internal_prices
  FOR EACH ROW WHEN (NEW.status = 'gm_approved' AND OLD.status IS DISTINCT FROM 'gm_approved')
  EXECUTE FUNCTION public._price_book_capture_decision();

-- Monthly scoreboard per sign family. "Banded" = the line had evidence and a
-- supplier price; bias = supplier unit vs the band's middle, signed, in %.
-- Won/lost count files whose deal is won/lost now; hours = file opened to price approved.
CREATE OR REPLACE FUNCTION public.price_book_scoreboard(_months integer DEFAULT 12)
RETURNS TABLE (
  month date, family text, lines bigint, files bigint, banded bigint,
  cost_inside_pct numeric, within_15_pct numeric, median_bias_pct numeric,
  selling_banded bigint, selling_inside_pct numeric,
  files_won bigint, files_lost bigint, median_hours_to_price numeric)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH d AS (
    SELECT x.*, date_trunc('month', x.decided_at)::date AS m, coalesce(x.family, 'other') AS fam,
           (x.tenders > 0 AND x.supplier_unit_sar IS NOT NULL AND x.cost_mid_sar > 0) AS has_band,
           (x.selling_low_sar IS NOT NULL AND x.selling_unit_sar IS NOT NULL) AS has_sell,
           (x.supplier_unit_sar - x.cost_mid_sar) / nullif(x.cost_mid_sar, 0) * 100 AS bias,
           o.won_at, o.lost_at,
           extract(epoch FROM x.decided_at - pf.created_at) / 3600 AS hours
      FROM public.price_book_decisions x
      JOIN public.pricing_files pf ON pf.id = x.file_id
      JOIN public.opportunities o ON o.id = pf.opportunity_id
     WHERE x.decided_at >= date_trunc('month', now()) - make_interval(months => greatest(_months, 1) - 1)
  ), g AS (
    SELECT m, fam, count(*) AS lines, count(DISTINCT file_id) AS files,
           count(*) FILTER (WHERE has_band) AS banded,
           count(*) FILTER (WHERE has_band AND supplier_unit_sar BETWEEN cost_low_sar AND cost_high_sar) AS inside,
           count(*) FILTER (WHERE has_band AND abs(bias) <= 15) AS within15,
           percentile_cont(0.5) WITHIN GROUP (ORDER BY bias) FILTER (WHERE has_band) AS med_bias,
           count(*) FILTER (WHERE has_sell) AS sell_banded,
           count(*) FILTER (WHERE has_sell AND selling_unit_sar BETWEEN selling_low_sar AND selling_high_sar) AS sell_inside,
           count(DISTINCT file_id) FILTER (WHERE won_at IS NOT NULL) AS won,
           count(DISTINCT file_id) FILTER (WHERE lost_at IS NOT NULL AND won_at IS NULL) AS lost
      FROM d GROUP BY m, fam
  )
  SELECT g.m, g.fam, g.lines, g.files, g.banded,
         round(100.0 * g.inside / nullif(g.banded, 0), 1),
         round(100.0 * g.within15 / nullif(g.banded, 0), 1),
         round(g.med_bias::numeric, 1),
         g.sell_banded,
         round(100.0 * g.sell_inside / nullif(g.sell_banded, 0), 1),
         g.won, g.lost,
         -- Per approved price, not per line: a big file must not weigh more.
         (SELECT round(percentile_cont(0.5) WITHIN GROUP (ORDER BY h.hours)::numeric, 1)
            FROM (SELECT DISTINCT d2.internal_price_id, d2.hours FROM d d2 WHERE d2.m = g.m AND d2.fam = g.fam) h)
    FROM g ORDER BY g.m DESC, g.lines DESC;
$$;

-- Promotion rule per sign family (spec): >=80% of lines within ±15% of the band's
-- middle, on >=100 lines from >=10 deals, median signed bias within ±5%. It is
-- computed over a rolling window, so a family that drifts is demoted by itself.
CREATE OR REPLACE FUNCTION public.price_book_promotion(_months integer DEFAULT 12)
RETURNS TABLE (family text, lines bigint, deals bigint, within_15_pct numeric, median_bias_pct numeric, promoted boolean)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH d AS (
    SELECT coalesce(x.family, 'other') AS fam, pf.opportunity_id,
           (x.supplier_unit_sar - x.cost_mid_sar) / x.cost_mid_sar * 100 AS bias
      FROM public.price_book_decisions x
      JOIN public.pricing_files pf ON pf.id = x.file_id
     WHERE x.tenders > 0 AND x.supplier_unit_sar IS NOT NULL AND x.cost_mid_sar > 0
       AND x.decided_at >= now() - make_interval(months => greatest(_months, 1))
  ), s AS (
    SELECT fam, count(*) AS n, count(DISTINCT opportunity_id) AS deals,
           100.0 * count(*) FILTER (WHERE abs(bias) <= 15) / count(*) AS w15,
           percentile_cont(0.5) WITHIN GROUP (ORDER BY bias)::numeric AS mb
      FROM d GROUP BY fam
  )
  SELECT fam, n, deals, round(w15, 1), round(mb, 1),
         (n >= 100 AND deals >= 10 AND w15 >= 80 AND abs(mb) <= 5)
    FROM s ORDER BY n DESC;
$$;

REVOKE ALL ON FUNCTION public.price_book_scoreboard(integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.price_book_promotion(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.price_book_scoreboard(integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.price_book_promotion(integer) TO authenticated, service_role;
