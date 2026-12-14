-- The same project quoted to several contractors is one deal per contractor;
-- the master list links a secondary deal to the primary through
-- extra_data.value_counted_on (20261118120000). Their BOQs are mostly the same
-- consultant's lines, so a line already priced for one contractor should be in
-- front of Zayed and Kalas when they price it for another: one supplier ask,
-- one price for the same item (spec 2026-12-14, "groups identical lines across
-- contractor variants").
--
-- Identical = same sign type, and the same description and dimensions once case,
-- spacing and punctuation are ignored. A line with a sign type but neither a
-- description nor dimensions matches nothing: "ID-01" alone is not evidence that
-- two consultants meant the same sign.

CREATE OR REPLACE FUNCTION public._boq_line_match_key(_sign_type text, _description text, _dimensions text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = public AS $$
  SELECT CASE
    WHEN nullif(btrim(_sign_type), '') IS NULL
      OR (nullif(btrim(_description), '') IS NULL AND nullif(btrim(_dimensions), '') IS NULL) THEN NULL
    ELSE concat_ws('|',
      regexp_replace(lower(_sign_type), '[^[:alnum:]]+', '', 'g'),
      btrim(regexp_replace(lower(coalesce(_description, '')), '[^[:alnum:]]+', ' ', 'g')),
      regexp_replace(lower(coalesce(_dimensions, '')), '[^[:alnum:].]+', '', 'g'))
  END
$$;

-- The deal's quote group: the primary deal's id. A malformed link counts as none.
CREATE OR REPLACE FUNCTION public._opportunity_quote_group(_id uuid, _extra jsonb)
RETURNS uuid LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = public AS $$
  SELECT CASE WHEN _extra->>'value_counted_on' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              THEN (_extra->>'value_counted_on')::uuid ELSE _id END
$$;

-- Per line of the file: the identical line in the other contractors' pricing
-- files, with that file's supplier unit and selling unit. Cost comes from
-- pricing_selling_grid, which returns nothing to anyone who cannot read cost.
CREATE OR REPLACE FUNCTION public.pricing_file_variant_lines(_file_id uuid)
RETURNS TABLE (
  boq_line_id uuid, other_file_id uuid, other_opportunity_id uuid, other_project text, other_state text,
  other_line_number integer, supplier_unit_sar numeric, selling_unit_sar numeric, currency_mismatch boolean)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH me AS (
    SELECT f.boq_revision_id, o.id AS opp, public._opportunity_quote_group(o.id, o.extra_data) AS grp
      FROM public.pricing_files f JOIN public.opportunities o ON o.id = f.opportunity_id
     WHERE f.id = _file_id AND f.boq_revision_id IS NOT NULL
  ), other AS (
    SELECT f2.id, f2.state::text AS state, o2.id AS opp, o2.project_name
      FROM me
      JOIN public.opportunities o2 ON o2.id <> me.opp
       AND (o2.id = me.grp OR o2.extra_data->>'value_counted_on' = me.grp::text)
      JOIN public.pricing_files f2 ON f2.opportunity_id = o2.id AND f2.boq_revision_id IS NOT NULL
  ), mine AS (
    SELECT bl.id, public._boq_line_match_key(bl.sign_type, bl.description, bl.dimensions) AS k
      FROM me JOIN public.boq_lines bl ON bl.revision_id = me.boq_revision_id
  )
  SELECT m.id, ot.id, ot.opp, ot.project_name, ot.state, g.line_number,
         CASE WHEN g.quantity > 0 AND NOT g.currency_mismatch THEN round(g.materials / g.quantity, 2) END,
         CASE WHEN g.quantity > 0 THEN round(g.selling_price / g.quantity, 2) END,
         g.currency_mismatch
    FROM mine m
    CROSS JOIN other ot
    JOIN public.pricing_selling_grid g ON g.file_id = ot.id
    JOIN public.boq_lines ob ON ob.id = g.boq_line_id
   WHERE m.k IS NOT NULL
     AND public._boq_line_match_key(ob.sign_type, ob.description, ob.dimensions) = m.k
   ORDER BY m.id, ot.project_name, g.line_number;
$$;

REVOKE ALL ON FUNCTION public.pricing_file_variant_lines(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pricing_file_variant_lines(uuid) TO authenticated, service_role;
