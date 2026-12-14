-- =============================================================================
-- RFQ pricer, step 2: comparable historical lines and a band, cited by row id.
--
-- Design: docs/superpowers/specs/2026-12-14-rfq-pricer-design.md (step 2) and
-- the price-memory guardrails (2026-12-12 design section 7):
--   * evidence, not a confidence score: tenders counted, newest year, spread;
--   * staleness is a hard block: nothing inside the window => no band;
--   * one line per tender, so a scope quoted to five contractors or revised
--     three times is one piece of evidence;
--   * comparables come from one supplier's history (the archive is COSUN).
--
-- MATCH. Same family (never 'other'), same UoM class, same illumination,
-- mounting equal or unknown on either side, face area within x0.8..x1.25.
-- A comparable's rate is its line median, scaled by target area / its area —
-- the family + face-area model the 2026-12-14 measurements tested (21% of
-- lines within +-15%). That is why this proposes and a human decides.
--
-- Pure reads under the caller's RLS (SECURITY INVOKER): a user who cannot read
-- the price book gets no rows. Not applied remotely until approved.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.price_book_comparables(
  _family text, _mount text, _illuminated boolean, _face_area_m2 numeric,
  _uom_class text DEFAULT 'each', _on date DEFAULT CURRENT_DATE, _supplier text DEFAULT 'COSUN',
  _max_age_years integer DEFAULT 2, _exclude_tender text DEFAULT NULL, _limit integer DEFAULT 5)
RETURNS TABLE (
  line_id uuid, tender_code text, description text, face_area_m2 numeric, area_ratio numeric,
  quote_year integer, quote_date date, prices integer,
  median_rate_usd numeric, scaled_rate_usd numeric, median_rate_sar_selling numeric, scaled_rate_sar_selling numeric)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH cand AS (
    SELECT l.id, l.tender_code, l.description, l.face_area_m2, l.quote_year, l.quote_date,
           _face_area_m2 / l.face_area_m2 AS ratio,
           count(p.id)::int AS n,
           percentile_cont(0.5) WITHIN GROUP (ORDER BY p.rate_usd)::numeric AS med_usd,
           percentile_cont(0.5) WITHIN GROUP (ORDER BY p.rate_sar)::numeric AS med_sar
      FROM public.price_book_lines l
      JOIN public.price_book_line_prices p ON p.line_id = l.id
     WHERE _family IS DISTINCT FROM 'other' AND l.family = _family
       AND l.uom_class = _uom_class
       AND l.illuminated = _illuminated
       AND (l.mount = _mount OR l.mount = 'other' OR _mount = 'other')
       AND l.supplier = _supplier
       AND _face_area_m2 > 0 AND l.face_area_m2 > 0
       AND _face_area_m2 / l.face_area_m2 BETWEEN 0.8 AND 1.25
       AND l.quote_year BETWEEN extract(year FROM _on)::int - _max_age_years AND extract(year FROM _on)::int
       AND (l.quote_date IS NULL OR l.quote_date <= _on)
       AND l.tender_code IS DISTINCT FROM _exclude_tender
     GROUP BY l.id
  ), best AS (
    -- One line per tender: the closest in area, then the newest.
    SELECT DISTINCT ON (tender_code) *
      FROM cand
     ORDER BY tender_code, abs(ln(ratio)), quote_year DESC, id
  )
  SELECT id, tender_code, description, round(face_area_m2, 4), round(ratio, 3), quote_year, quote_date, n,
         round(med_usd, 2), round(med_usd * ratio, 2), round(med_sar, 2), round(med_sar * ratio, 2)
    FROM best
   ORDER BY abs(ln(ratio)), quote_year DESC, tender_code
   LIMIT greatest(_limit, 0);
$$;

-- The band over those comparables. tenders = 0 means no evidence: no band, route to the supplier.
CREATE OR REPLACE FUNCTION public.price_book_band(
  _family text, _mount text, _illuminated boolean, _face_area_m2 numeric,
  _uom_class text DEFAULT 'each', _on date DEFAULT CURRENT_DATE, _supplier text DEFAULT 'COSUN',
  _max_age_years integer DEFAULT 2, _exclude_tender text DEFAULT NULL, _limit integer DEFAULT 5)
RETURNS TABLE (
  tenders integer, newest_year integer, oldest_year integer, line_ids uuid[],
  cost_low_usd numeric, cost_mid_usd numeric, cost_high_usd numeric,
  fx_usd_sar numeric, cost_low_sar numeric, cost_mid_sar numeric, cost_high_sar numeric,
  selling_tenders integer, selling_low_sar numeric, selling_mid_sar numeric, selling_high_sar numeric)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = public AS $$
DECLARE _fx numeric := public.price_book_fx('USD', 'SAR', _on);
BEGIN
  -- Refuse, do not misreport: without access the FX rate is hidden too, and the
  -- "no rate decided" error below would be a false statement to that caller.
  IF auth.uid() IS NOT NULL
     AND NOT (public.can_read_commercial_cost(auth.uid()) OR public.is_pricer(auth.uid())) THEN
    RAISE EXCEPTION 'The price book is for pricers and cost readers. | سجل الأسعار للمسعّرين ومن يرى التكلفة.' USING ERRCODE = '42501';
  END IF;
  IF _fx IS NULL THEN
    RAISE EXCEPTION 'No USD->SAR rate is decided for %. | لا يوجد سعر صرف معتمد للدولار في %.', _on, _on USING ERRCODE = 'P0001';
  END IF;
  RETURN QUERY
  SELECT count(*)::int, max(c.quote_year), min(c.quote_year), coalesce(array_agg(c.line_id ORDER BY c.line_id), '{}'),
         min(c.scaled_rate_usd), round(percentile_cont(0.5) WITHIN GROUP (ORDER BY c.scaled_rate_usd)::numeric, 2), max(c.scaled_rate_usd),
         _fx,
         round(min(c.scaled_rate_usd) * _fx, 2),
         round((percentile_cont(0.5) WITHIN GROUP (ORDER BY c.scaled_rate_usd))::numeric * _fx, 2),
         round(max(c.scaled_rate_usd) * _fx, 2),
         count(c.scaled_rate_sar_selling)::int,
         min(c.scaled_rate_sar_selling),
         round(percentile_cont(0.5) WITHIN GROUP (ORDER BY c.scaled_rate_sar_selling)::numeric, 2),
         max(c.scaled_rate_sar_selling)
    FROM public.price_book_comparables(_family, _mount, _illuminated, _face_area_m2, _uom_class, _on, _supplier,
                                       _max_age_years, _exclude_tender, _limit) c;
END;
$$;

-- A BOQ line's own attributes, by the same rules the archive was classified with.
-- The structured mounting/illumination columns win over the description when filled.
CREATE OR REPLACE FUNCTION public.price_book_boq_line_attributes(_boq_line_id uuid)
RETURNS TABLE (family text, mount text, illuminated boolean, face_area_m2 numeric, uom_class text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT public.price_book_family(concat_ws(' ', b.sign_type, b.description)),
         CASE WHEN b.install_type IN ('pylon', 'floor') THEN 'freestanding'
              WHEN b.install_type = 'ceiling' THEN 'suspended'
              WHEN b.install_type IN ('wall_screw', 'double_tape') THEN 'wall'
              WHEN public.price_book_mount(b.mounting) <> 'other' THEN public.price_book_mount(b.mounting)
              ELSE public.price_book_mount(concat_ws(' ', b.sign_type, b.description)) END,
         CASE WHEN nullif(trim(b.illumination), '') IS NOT NULL
              THEN lower(b.illumination) !~ '^(no|none|n/?a|-)$' AND public.price_book_illuminated(b.illumination)
                   OR lower(b.illumination) ~ '^(yes|y)$'
              ELSE public.price_book_illuminated(concat_ws(' ', b.sign_type, b.description)) END,
         (SELECT s[1] * s[2] FROM (SELECT public.price_book_size(coalesce(b.dimensions, b.description)) s) z),
         public.price_book_uom_class(b.unit)
    FROM public.boq_lines b
   WHERE b.id = _boq_line_id;
$$;

REVOKE EXECUTE ON FUNCTION public.price_book_comparables(text, text, boolean, numeric, text, date, text, integer, text, integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.price_book_band(text, text, boolean, numeric, text, date, text, integer, text, integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.price_book_boq_line_attributes(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.price_book_comparables(text, text, boolean, numeric, text, date, text, integer, text, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.price_book_band(text, text, boolean, numeric, text, date, text, integer, text, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.price_book_boq_line_attributes(uuid) TO authenticated, service_role;
