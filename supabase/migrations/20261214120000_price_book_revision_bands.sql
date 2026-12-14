-- =============================================================================
-- RFQ pricer, step 4: one call for the pricing-file screen.
--
-- Every line of a BOQ revision with its attributes, its band and its
-- comparables, in the order the rfq_pricer agent chunks them (sort_order,
-- line_number, id), so the screen knows each chunk's first line.
-- SECURITY INVOKER: the caller's RLS on boq_lines and the price book applies;
-- a user who cannot read the price book gets the lines with no evidence.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.price_book_revision_bands(_revision_id uuid, _on date DEFAULT CURRENT_DATE)
RETURNS TABLE (
  boq_line_id uuid, line_position integer, family text, mount text, illuminated boolean, face_area_m2 numeric,
  uom_class text, tenders integer, newest_year integer, cost_low_sar numeric, cost_mid_sar numeric,
  cost_high_sar numeric, selling_tenders integer, selling_low_sar numeric, selling_mid_sar numeric,
  selling_high_sar numeric, comparables jsonb)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH me AS (
    -- Evidence only for those who may read the price book; everyone else gets the lines alone
    -- (without this the FX lookup, empty under their RLS, would make price_book_band raise).
    SELECT public.can_read_commercial_cost(auth.uid()) OR public.is_pricer(auth.uid()) AS reads_book
  ), l AS (
    SELECT b.id, row_number() OVER (ORDER BY b.sort_order NULLS LAST, b.line_number NULLS LAST, b.id)::int AS pos
      FROM public.boq_lines b WHERE b.revision_id = _revision_id
  )
  SELECT l.id, l.pos, a.family, a.mount, a.illuminated, a.face_area_m2, a.uom_class,
         coalesce(bd.tenders, 0), bd.newest_year, bd.cost_low_sar, bd.cost_mid_sar, bd.cost_high_sar,
         coalesce(bd.selling_tenders, 0), bd.selling_low_sar, bd.selling_mid_sar, bd.selling_high_sar,
         coalesce(cm.list, '[]'::jsonb)
    FROM l
    CROSS JOIN LATERAL public.price_book_boq_line_attributes(l.id) a
    LEFT JOIN LATERAL (
      -- The gate is an outer row g, not a WHERE (a function in FROM runs before a WHERE filters it);
      -- the arguments come from g, and OFFSET 0 keeps the planner from flattening g away.
      SELECT b.* FROM (SELECT a.family f, a.mount m, a.illuminated i, a.face_area_m2 x, a.uom_class u
                        WHERE a.family <> 'other' AND a.face_area_m2 > 0 AND (SELECT reads_book FROM me) OFFSET 0) g
      CROSS JOIN LATERAL public.price_book_band(g.f, g.m, g.i, g.x, g.u, _on) b
    ) bd ON true
    LEFT JOIN LATERAL (
      SELECT jsonb_agg(jsonb_build_object(
               'line_id', c.line_id, 'description', left(c.description, 200), 'quote_year', c.quote_year,
               'area_ratio', c.area_ratio,
               'cost_sar', round(c.scaled_rate_usd * public.price_book_fx('USD', 'SAR', _on), 2),
               'selling_sar', c.scaled_rate_sar_selling)
             ORDER BY abs(ln(c.area_ratio)), c.quote_year DESC) AS list
        FROM (SELECT a.family f, a.mount m, a.illuminated i, a.face_area_m2 x, a.uom_class u
               WHERE a.family <> 'other' AND a.face_area_m2 > 0 AND (SELECT reads_book FROM me) OFFSET 0) g
        CROSS JOIN LATERAL public.price_book_comparables(g.f, g.m, g.i, g.x, g.u, _on) c
    ) cm ON true
   ORDER BY l.pos;
$$;
REVOKE EXECUTE ON FUNCTION public.price_book_revision_bands(uuid, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.price_book_revision_bands(uuid, date) TO authenticated, service_role;
