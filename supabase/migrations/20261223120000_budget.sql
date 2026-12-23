-- Phase 5-1 + 7-4: the company budget and its comparison with the ledger mirror (finance plan).
-- Cycle: draft (finance) -> submitted (finance) -> approved (an executive who is not the preparer).
-- An approved version is never edited; a change is a new "revised" version with a reason.
-- Revenue is entered by finance by line item. The plan's three revenue layers (signed contracts, weighted
-- pipeline, targets), bank guarantees and the Excel template are NOT part of this migration.

CREATE OR REPLACE FUNCTION public.can_approve_budget(_uid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.can_reopen_ledger_period(_uid)
$$;

CREATE TABLE public.budget_versions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fiscal_year     int  NOT NULL CHECK (fiscal_year BETWEEN 2020 AND 2100),
  kind            text NOT NULL CHECK (kind IN ('original','revised')),
  status          text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','submitted','approved')),
  note            text,
  revision_reason text,
  prepared_by     uuid NOT NULL REFERENCES auth.users(id),
  submitted_at    timestamptz,
  approved_by     uuid REFERENCES auth.users(id),
  approved_at     timestamptz,
  return_reason   text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CHECK (kind = 'original' OR length(btrim(coalesce(revision_reason, ''))) >= 5)
);
CREATE UNIQUE INDEX budget_one_approved_original ON public.budget_versions (fiscal_year) WHERE kind = 'original' AND status = 'approved';

CREATE TABLE public.budget_lines (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL REFERENCES public.budget_versions(id) ON DELETE CASCADE,
  category   text NOT NULL CHECK (category IN ('revenue','direct_cost','overhead','finance','capex')),
  line_item  text NOT NULL CHECK (length(btrim(line_item)) BETWEEN 1 AND 60),
  month      date NOT NULL CHECK (month = date_trunc('month', month)::date),
  amount     numeric(18,2) NOT NULL CHECK (amount >= 0 AND amount < 1000000000000),
  UNIQUE (version_id, category, line_item, month)
);

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['budget_versions','budget_lines'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', t);
    EXECUTE format('CREATE POLICY "budget readers" ON public.%I FOR SELECT TO authenticated USING (public.can_read_ledger((SELECT auth.uid())))', t);
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.budget_version_create(_year int, _kind text, _reason text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE vid uuid;
BEGIN
  IF NOT public.can_write_ledger(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed. | غير مسموح.' USING ERRCODE = '42501';
  END IF;
  IF _kind = 'revised' AND NOT EXISTS (SELECT 1 FROM public.budget_versions WHERE fiscal_year = _year AND kind = 'original' AND status = 'approved') THEN
    RAISE EXCEPTION 'A revision needs an approved original for that year. | التعديل يحتاج موازنة أصلية معتمدة لتلك السنة.' USING ERRCODE = '23514';
  END IF;
  INSERT INTO public.budget_versions (fiscal_year, kind, revision_reason, prepared_by)
  VALUES (_year, _kind, nullif(btrim(_reason), ''), auth.uid()) RETURNING id INTO vid;
  RETURN vid;
END $$;

-- Replaces all lines of a draft. Months must be first-of-month dates inside the version's fiscal year.
CREATE OR REPLACE FUNCTION public.budget_lines_save(_version uuid, _lines jsonb) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v public.budget_versions; n int;
BEGIN
  IF NOT public.can_write_ledger(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed. | غير مسموح.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v FROM public.budget_versions WHERE id = _version FOR UPDATE;
  IF NOT FOUND OR v.status <> 'draft' THEN
    RAISE EXCEPTION 'Only a draft can be edited. | المسودة فقط تُعدَّل.' USING ERRCODE = '23514';
  END IF;
  IF _lines IS NULL OR jsonb_typeof(_lines) <> 'array' OR jsonb_array_length(_lines) > 3000 THEN
    RAISE EXCEPTION 'Lines must be an array of at most 3000. | السطور مصفوفة بحد أقصى 3000.' USING ERRCODE = '23514';
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(_lines) e
             WHERE extract(year FROM (e->>'month')::date) <> v.fiscal_year) THEN
    RAISE EXCEPTION 'A month is outside the fiscal year. | شهر خارج السنة المالية.' USING ERRCODE = '23514';
  END IF;
  DELETE FROM public.budget_lines WHERE version_id = _version;
  INSERT INTO public.budget_lines (version_id, category, line_item, month, amount)
  SELECT _version, e->>'category', btrim(e->>'line_item'), (e->>'month')::date, (e->>'amount')::numeric
  FROM jsonb_array_elements(_lines) e;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION public.budget_submit(_version uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.can_write_ledger(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed. | غير مسموح.' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.budget_lines WHERE version_id = _version) THEN
    RAISE EXCEPTION 'An empty budget cannot be submitted. | لا تُقدَّم موازنة فارغة.' USING ERRCODE = '23514';
  END IF;
  UPDATE public.budget_versions SET status = 'submitted', submitted_at = now(), return_reason = NULL
   WHERE id = _version AND status = 'draft';
  IF NOT FOUND THEN RAISE EXCEPTION 'Only a draft can be submitted. | المسودة فقط تُقدَّم.' USING ERRCODE = '23514'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.budget_approve(_version uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v public.budget_versions;
BEGIN
  IF NOT public.can_approve_budget(auth.uid()) THEN
    RAISE EXCEPTION 'Only the GM approves a budget. | اعتماد الموازنة للمدير العام فقط.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v FROM public.budget_versions WHERE id = _version FOR UPDATE;
  IF NOT FOUND OR v.status <> 'submitted' THEN
    RAISE EXCEPTION 'Only a submitted budget is approved. | المقدَّمة فقط تُعتمد.' USING ERRCODE = '23514';
  END IF;
  IF v.prepared_by = auth.uid() THEN
    RAISE EXCEPTION 'The preparer does not approve their own budget. | المُعدّ لا يعتمد موازنته.' USING ERRCODE = '42501';
  END IF;
  IF v.kind = 'original' AND EXISTS (SELECT 1 FROM public.budget_versions WHERE fiscal_year = v.fiscal_year AND kind = 'original' AND status = 'approved') THEN
    RAISE EXCEPTION 'That year already has an approved original; revise it. | لتلك السنة موازنة أصلية معتمدة؛ استخدم تعديلاً.' USING ERRCODE = '23514';
  END IF;
  UPDATE public.budget_versions SET status = 'approved', approved_by = auth.uid(), approved_at = now() WHERE id = _version;
END $$;

CREATE OR REPLACE FUNCTION public.budget_return(_version uuid, _reason text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.can_approve_budget(auth.uid()) THEN
    RAISE EXCEPTION 'Only the GM returns a budget. | إرجاع الموازنة للمدير العام فقط.' USING ERRCODE = '42501';
  END IF;
  IF length(btrim(coalesce(_reason, ''))) < 5 THEN
    RAISE EXCEPTION 'A reason is required. | السبب مطلوب.' USING ERRCODE = '23514';
  END IF;
  UPDATE public.budget_versions SET status = 'draft', return_reason = btrim(_reason), submitted_at = NULL
   WHERE id = _version AND status = 'submitted';
  IF NOT FOUND THEN RAISE EXCEPTION 'Only a submitted budget is returned. | المقدَّمة فقط تُرجَع.' USING ERRCODE = '23514'; END IF;
END $$;

-- Budget against the mirror, by category and line item, for the months from _from to _to. Actual comes from the
-- mapped accounts' line items, so the budget's line items must be the ones used in the management map. A line item
-- that has actuals but no budget shows up with budget 0 (unbudgeted spending). Capex has no ledger counterpart here.
CREATE OR REPLACE FUNCTION public.budget_vs_actual(_version uuid, _from date, _to date)
RETURNS TABLE (category text, line_item text, budget numeric, actual numeric, variance numeric, variance_pct numeric)
LANGUAGE sql STABLE SET search_path = public AS $$
  WITH b AS (
    SELECT l.category, l.line_item, sum(l.amount) AS amt FROM public.budget_lines l
    WHERE l.version_id = _version AND l.month BETWEEN date_trunc('month', _from)::date AND date_trunc('month', _to)::date
    GROUP BY 1, 2),
  a AS (SELECT s.mgmt_class AS category, s.line_item, s.amount FROM public.ledger_income_statement(_from, _to) s
        WHERE s.mgmt_class IN ('revenue','direct_cost','overhead','finance'))
  SELECT c, i, coalesce(b.amt, 0), CASE WHEN c = 'capex' THEN NULL ELSE coalesce(a.amount, 0) END,
         CASE WHEN c = 'capex' THEN NULL ELSE coalesce(a.amount, 0) - coalesce(b.amt, 0) END,
         CASE WHEN c <> 'capex' AND coalesce(b.amt, 0) > 0 THEN round((coalesce(a.amount, 0) - b.amt) / b.amt * 100, 1) END
  FROM b FULL JOIN a ON a.category = b.category AND a.line_item = b.line_item
  CROSS JOIN LATERAL (SELECT coalesce(b.category, a.category) AS c, coalesce(b.line_item, a.line_item) AS i) k
  ORDER BY array_position(ARRAY['revenue','direct_cost','overhead','finance','capex'], c), i
$$;

REVOKE ALL ON FUNCTION public.can_approve_budget(uuid), public.budget_version_create(int,text,text), public.budget_lines_save(uuid,jsonb),
  public.budget_submit(uuid), public.budget_approve(uuid), public.budget_return(uuid,text), public.budget_vs_actual(uuid,date,date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.budget_version_create(int,text,text), public.budget_lines_save(uuid,jsonb),
  public.budget_submit(uuid), public.budget_approve(uuid), public.budget_return(uuid,text), public.budget_vs_actual(uuid,date,date) TO authenticated;
