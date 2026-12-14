-- =============================================================================
-- RFQ pricer, step 1: the archive's supplier cost as price-book lines.
--
-- Design: docs/superpowers/specs/2026-12-14-rfq-pricer-design.md (step 1).
-- Rows come from scripts/price-book/build.ts over the local archive extraction;
-- this migration ships the empty tables only. Loading production is a separate,
-- approval-gated step.
--
-- SHAPE. One line per (tender, item); one price per distinct (contractor,
-- supplier USD ex-works rate, selling SAR rate). Contractor variants and
-- revision rates are prices on one line, so a scope quoted to five contractors
-- is one tender of evidence, not five. Comparisons use per-tender medians.
--
-- CURRENCY (DECISIONS 2026-12-14). Supplier cost is stored in USD as the
-- archive gives it. It reaches the SAR-only pricing engine only through
-- price_book_fx(), whose rates are dated rows: USD->SAR 3.75 (the SAMA peg).
-- A rate change is a new row; old rows are never edited. No CNY re-basing.
--
-- ACCESS. Same as the register: cost readers and pricers. A supplier sees zero
-- rows — the book is a competitor's price history.
-- =============================================================================

-- ============ 1. Dated exchange rates ============
CREATE TABLE IF NOT EXISTS public.price_book_fx_rates (
  from_currency  text NOT NULL CHECK (from_currency ~ '^[A-Z]{3}$'),
  to_currency    text NOT NULL CHECK (to_currency ~ '^[A-Z]{3}$'),
  effective_from date NOT NULL,
  rate           numeric NOT NULL CHECK (rate > 0),
  decided_on     date NOT NULL,
  note           text NOT NULL,
  PRIMARY KEY (from_currency, to_currency, effective_from)
);
COMMENT ON TABLE public.price_book_fx_rates IS
  'Dated currency decisions for the price book. Append-only: a change is a new row with its own effective_from.';

INSERT INTO public.price_book_fx_rates (from_currency, to_currency, effective_from, rate, decided_on, note)
VALUES ('USD', 'SAR', DATE '2000-01-01', 3.75, DATE '2026-12-14',
        'SAMA peg. Mo, DECISIONS 2026-12-14: USD ex-works kept as quoted, converted at 3.75, no CNY re-basing.')
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.price_book_fx_append_only()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'Exchange rates are append-only; add a row with a new effective_from. | أسعار الصرف لا تُعدَّل؛ أضف سطراً بتاريخ جديد.'
    USING ERRCODE = 'P0001';
END;
$$;
DROP TRIGGER IF EXISTS trg_price_book_fx_append_only ON public.price_book_fx_rates;
CREATE TRIGGER trg_price_book_fx_append_only
  BEFORE UPDATE OR DELETE ON public.price_book_fx_rates
  FOR EACH ROW EXECUTE FUNCTION public.price_book_fx_append_only();

-- The rate in force on a date; NULL when no decision covers it (callers must refuse, not guess).
CREATE OR REPLACE FUNCTION public.price_book_fx(_from text, _to text, _on date)
RETURNS numeric LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT CASE WHEN _from = _to THEN 1::numeric ELSE (
    SELECT rate FROM public.price_book_fx_rates
     WHERE from_currency = _from AND to_currency = _to AND effective_from <= _on
     ORDER BY effective_from DESC LIMIT 1) END;
$$;

-- ============ 2. Lines ============
CREATE TABLE IF NOT EXISTS public.price_book_lines (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tender_code  text NOT NULL,          -- no FK: 2025 codes have no register rows yet
  item_key     text NOT NULL,          -- normalised description | size, the dedup key
  description  text NOT NULL,
  family       text NOT NULL CHECK (family IN ('pylon_totem','channel_letters','directory_map','directional',
                 'regulatory_safety','vehicular_parking','identification','informational','other')),
  mount        text NOT NULL CHECK (mount IN ('suspended','freestanding','wall','other')),
  illuminated  boolean NOT NULL,
  size_a_m     numeric CHECK (size_a_m > 0 AND size_a_m <= 30),   -- largest side
  size_b_m     numeric CHECK (size_b_m > 0 AND size_b_m <= 30),   -- second side
  size_c_m     numeric CHECK (size_c_m > 0 AND size_c_m <= 30),   -- depth, when three were given
  face_area_m2 numeric GENERATED ALWAYS AS (size_a_m * size_b_m) STORED,
  material     text,
  uom          text,
  uom_class    text NOT NULL CHECK (uom_class IN ('each','m2','lm','other')),
  supplier     text NOT NULL,
  quote_year   integer CHECK (quote_year BETWEEN 2015 AND 2100),
  quote_date   date,                   -- from the register where it has one; NULL otherwise
  origin       text NOT NULL,          -- which load produced it, e.g. archive_2025_2026
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tender_code, item_key),
  CHECK ((size_a_m IS NULL) = (size_b_m IS NULL)),
  CHECK (size_c_m IS NULL OR size_a_m IS NOT NULL)
);
COMMENT ON COLUMN public.price_book_lines.supplier IS
  'Assumed COSUN for the 2025-2026 archive: 100 of 100 Production/ invoices are COSUN. Partition comparables by it.';
COMMENT ON COLUMN public.price_book_lines.face_area_m2 IS
  'Product of the two largest sides, so W x H x D and W x D x H give the same face.';
CREATE INDEX IF NOT EXISTS price_book_lines_match_idx
  ON public.price_book_lines (family, mount, illuminated, uom_class, face_area_m2);

CREATE OR REPLACE FUNCTION public.price_book_reject_excluded_line()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _label text;
BEGIN
  SELECT label INTO _label FROM public.price_book_excluded
   WHERE code IS NOT NULL AND (NEW.tender_code = code OR NEW.tender_code LIKE code || '-%');
  IF _label IS NOT NULL THEN
    RAISE EXCEPTION 'This project is excluded from the price book: % | هذا المشروع مستثنى من كتاب الأسعار: %',
      _label, _label USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.price_book_reject_excluded_line() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_price_book_lines_excluded ON public.price_book_lines;
CREATE TRIGGER trg_price_book_lines_excluded
  BEFORE INSERT OR UPDATE OF tender_code ON public.price_book_lines
  FOR EACH ROW EXECUTE FUNCTION public.price_book_reject_excluded_line();

-- ============ 3. Prices ============
CREATE TABLE IF NOT EXISTS public.price_book_line_prices (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  line_id      uuid NOT NULL REFERENCES public.price_book_lines(id) ON DELETE CASCADE,
  contractor   text,
  revision     text,
  source_path  text NOT NULL,          -- the OneDrive workbook, for tracing a figure back
  source_sheet text,
  source_row   text,                   -- row or cell label as the workbook gave it
  qty          numeric,
  rate_usd     numeric NOT NULL CHECK (rate_usd > 0),   -- supplier ex-works, per unit
  rate_sar     numeric CHECK (rate_sar > 0),            -- PHC's selling rate on the same row, when given
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS price_book_line_prices_line_idx ON public.price_book_line_prices (line_id);

-- ============ 4. Who may read it ============
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['price_book_fx_rates','price_book_lines','price_book_line_prices'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS "Price book readable by pricers and cost readers" ON public.%I', t);
    EXECUTE format('CREATE POLICY "Price book readable by pricers and cost readers" ON public.%I FOR SELECT TO authenticated
      USING (public.can_read_commercial_cost((SELECT auth.uid())) OR public.is_pricer((SELECT auth.uid())))', t);
    EXECUTE format('DROP POLICY IF EXISTS audit_session_boundary ON public.%I', t);
    EXECUTE format('CREATE POLICY audit_session_boundary ON public.%I AS RESTRICTIVE FOR ALL TO authenticated
      USING ((SELECT public.has_app_access(auth.uid()))) WITH CHECK ((SELECT public.has_app_access(auth.uid())))', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', t);
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
END $$;
REVOKE EXECUTE ON FUNCTION public.price_book_fx(text, text, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.price_book_fx(text, text, date) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.price_book_fx_append_only() FROM PUBLIC, anon, authenticated;
