-- Phase 7-2 (allocation) and 7-3 (management statements, ageing, data-quality checks) on top of 20261223100000.
-- Everything here reads the accepted runs only. Nothing posts to Al-Awael.

-- ============ 1. The lines reports read ============
-- Each run carries its own opening lines; only the earliest accepted run's openings count, or an
-- opening balance would be added once per month. A gap between runs is flagged by ledger_data_quality().
CREATE VIEW public.ledger_effective_lines WITH (security_invoker = true) AS
  SELECT l.* FROM public.ledger_journal_lines l
  JOIN public.ledger_sync_runs r ON r.id = l.run_id AND r.status = 'accepted'
  WHERE NOT l.is_opening
     OR r.period_from = (SELECT min(period_from) FROM public.ledger_sync_runs WHERE status = 'accepted');

-- Fills the management map for accounts that have none yet (the suggestion from the account tree).
-- Never overwrites a choice already made: those rows are skipped.
CREATE OR REPLACE FUNCTION public.mgmt_account_map_set_many(_rows jsonb) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n int;
BEGIN
  IF NOT public.can_write_ledger(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed. | غير مسموح.' USING ERRCODE = '42501';
  END IF;
  IF _rows IS NULL OR jsonb_typeof(_rows) <> 'array' OR jsonb_array_length(_rows) > 5000 THEN
    RAISE EXCEPTION 'Rows must be an array of at most 5000. | الصفوف مصفوفة بحد أقصى 5000.' USING ERRCODE = '23514';
  END IF;
  INSERT INTO public.mgmt_account_map (account_code, mgmt_class, line_item, updated_by)
  SELECT e->>'code', e->>'class', nullif(btrim(e->>'line_item'), ''), auth.uid()
  FROM jsonb_array_elements(_rows) e
  WHERE EXISTS (SELECT 1 FROM public.ledger_accounts a WHERE a.code = e->>'code')
  ON CONFLICT (account_code) DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

-- ============ 2. Allocation (7-2) ============
CREATE TABLE public.ledger_alloc_rules (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_text  text NOT NULL CHECK (length(btrim(match_text)) >= 3),
  cost_center text NOT NULL CHECK (cost_center ~ '^[A-Za-z0-9-]{1,20}$'),
  active      boolean NOT NULL DEFAULT true,
  created_by  uuid REFERENCES auth.users(id),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ledger_alloc_rules_text ON public.ledger_alloc_rules (lower(btrim(match_text)));

CREATE TABLE public.ledger_cost_center_links (
  cost_center text PRIMARY KEY CHECK (cost_center ~ '^[A-Za-z0-9-]{1,20}$'),
  contract_id uuid NOT NULL REFERENCES public.contracts(id),
  updated_by  uuid REFERENCES auth.users(id),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['ledger_alloc_rules','ledger_cost_center_links'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', t);
    EXECUTE format('CREATE POLICY "ledger readers" ON public.%I FOR SELECT TO authenticated USING (public.can_read_ledger((SELECT auth.uid())))', t);
  END LOOP;
END $$;

REVOKE ALL ON public.ledger_effective_lines FROM anon, authenticated;
GRANT SELECT ON public.ledger_effective_lines TO authenticated;

-- Revenue and direct-cost lines with the tag Ahmed (or a rule he approved) put on them.
CREATE VIEW public.ledger_allocatable WITH (security_invoker = true) AS
  SELECT l.line_key, l.entry_date, l.entry_no, l.doc, l.account_code, a.name AS account_name, m.mgmt_class,
         l.debit, l.credit, l.memo,
         d.cost_center, d.project_code, d.party, coalesce(d.needs_review, false) AS needs_review, d.source
  FROM public.ledger_effective_lines l
  JOIN public.mgmt_account_map m ON m.account_code = l.account_code AND m.mgmt_class IN ('revenue','direct_cost')
  JOIN public.ledger_accounts a ON a.code = l.account_code
  LEFT JOIN public.ledger_line_dims d ON d.line_key = l.line_key
  WHERE NOT l.is_opening;
REVOKE ALL ON public.ledger_allocatable FROM anon, authenticated;
GRANT SELECT ON public.ledger_allocatable TO authenticated;

CREATE OR REPLACE FUNCTION public.ledger_dim_set(_line_keys text[], _cost_center text, _project_code text, _party text)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n int;
BEGIN
  IF NOT public.can_write_ledger(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed. | غير مسموح.' USING ERRCODE = '42501';
  END IF;
  IF _line_keys IS NULL OR cardinality(_line_keys) = 0 OR cardinality(_line_keys) > 500 THEN
    RAISE EXCEPTION 'Choose 1..500 lines. | اختر من 1 إلى 500 سطر.' USING ERRCODE = '23514';
  END IF;
  IF _cost_center IS NULL OR _cost_center !~ '^[A-Za-z0-9-]{1,20}$' THEN
    RAISE EXCEPTION 'A cost-centre code is required. | رمز مركز الكلفة مطلوب.' USING ERRCODE = '23514';
  END IF;
  INSERT INTO public.ledger_line_dims (line_key, entry_no, doc, account_code, cost_center, project_code, party, needs_review, source, set_by)
  SELECT l.line_key, l.entry_no, l.doc, l.account_code, _cost_center, nullif(btrim(_project_code), ''), nullif(btrim(_party), ''), false, 'manual', auth.uid()
  FROM public.ledger_effective_lines l WHERE l.line_key = ANY (_line_keys) AND NOT l.is_opening
  ON CONFLICT (line_key) DO UPDATE SET cost_center = EXCLUDED.cost_center, project_code = EXCLUDED.project_code,
    party = EXCLUDED.party, needs_review = false, source = 'manual', rule_id = NULL, set_by = auth.uid(), set_at = now();
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION public.ledger_dim_confirm(_line_keys text[]) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n int;
BEGIN
  IF NOT public.can_write_ledger(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed. | غير مسموح.' USING ERRCODE = '42501';
  END IF;
  UPDATE public.ledger_line_dims SET needs_review = false, set_by = auth.uid(), set_at = now()
   WHERE line_key = ANY (coalesce(_line_keys, '{}'::text[])) AND needs_review;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION public.ledger_rule_add(_match_text text, _cost_center text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE rid uuid;
BEGIN
  IF NOT public.can_write_ledger(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed. | غير مسموح.' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.ledger_alloc_rules (match_text, cost_center, created_by)
  VALUES (btrim(_match_text), _cost_center, auth.uid()) RETURNING id INTO rid;
  RETURN rid;
END $$;

CREATE OR REPLACE FUNCTION public.ledger_rule_set_active(_id uuid, _active boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.can_write_ledger(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed. | غير مسموح.' USING ERRCODE = '42501';
  END IF;
  UPDATE public.ledger_alloc_rules SET active = _active WHERE id = _id;
  IF NOT FOUND THEN RAISE EXCEPTION 'No such rule. | القاعدة غير موجودة.' USING ERRCODE = '23514'; END IF;
END $$;

-- Applies Ahmed's active rules to lines nobody tagged yet. A line two rules send to different cost
-- centres is left alone. Rule-made tags are marked source='rule' so they can be told apart and re-reviewed.
CREATE OR REPLACE FUNCTION public.ledger_rules_apply() RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n int;
BEGIN
  IF NOT public.can_write_ledger(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed. | غير مسموح.' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.ledger_line_dims (line_key, entry_no, doc, account_code, cost_center, needs_review, source, rule_id, set_by)
  SELECT x.line_key, x.entry_no, x.doc, x.account_code, x.cost_center, false, 'rule', x.rule_id, auth.uid()
  FROM (
    SELECT l.line_key, l.entry_no, l.doc, l.account_code,
           min(r.cost_center) AS cost_center, (array_agg(r.id ORDER BY r.created_at))[1] AS rule_id
    FROM public.ledger_allocatable l
    JOIN public.ledger_alloc_rules r ON r.active AND position(lower(btrim(r.match_text)) IN lower(l.memo)) > 0
    WHERE l.cost_center IS NULL
    GROUP BY l.line_key, l.entry_no, l.doc, l.account_code
    HAVING count(DISTINCT r.cost_center) = 1
  ) x
  ON CONFLICT (line_key) DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION public.ledger_cc_link_set(_cost_center text, _contract_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.can_write_ledger(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed. | غير مسموح.' USING ERRCODE = '42501';
  END IF;
  IF _contract_id IS NULL THEN
    DELETE FROM public.ledger_cost_center_links WHERE cost_center = _cost_center;
  ELSE
    INSERT INTO public.ledger_cost_center_links (cost_center, contract_id, updated_by) VALUES (_cost_center, _contract_id, auth.uid())
    ON CONFLICT (cost_center) DO UPDATE SET contract_id = EXCLUDED.contract_id, updated_by = auth.uid(), updated_at = now();
  END IF;
END $$;

-- ============ 3. Statements (7-3). All SECURITY INVOKER: the table policies decide who sees what. ============
CREATE OR REPLACE FUNCTION public.ledger_trial_balance(_from date, _to date)
RETURNS TABLE (account_code text, account_name text, mgmt_class text, opening numeric, period_debit numeric, period_credit numeric, closing numeric)
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT a.code, a.name, coalesce(m.mgmt_class, 'unmapped'),
    coalesce(sum(l.debit - l.credit) FILTER (WHERE l.is_opening OR l.entry_date < _from), 0),
    coalesce(sum(l.debit)  FILTER (WHERE NOT l.is_opening AND l.entry_date BETWEEN _from AND _to), 0),
    coalesce(sum(l.credit) FILTER (WHERE NOT l.is_opening AND l.entry_date BETWEEN _from AND _to), 0),
    coalesce(sum(l.debit - l.credit) FILTER (WHERE l.is_opening OR l.entry_date <= _to), 0)
  FROM public.ledger_effective_lines l
  JOIN public.ledger_accounts a ON a.code = l.account_code
  LEFT JOIN public.mgmt_account_map m ON m.account_code = a.code
  GROUP BY a.code, a.name, m.mgmt_class
  ORDER BY a.code
$$;

-- Mapped income-statement classes only; accounts without a mapping are listed by ledger_data_quality().
CREATE OR REPLACE FUNCTION public.ledger_income_statement(_from date, _to date)
RETURNS TABLE (mgmt_class text, line_item text, amount numeric)
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT m.mgmt_class, coalesce(m.line_item, ''),
         round(sum(CASE WHEN m.mgmt_class = 'revenue' THEN l.credit - l.debit ELSE l.debit - l.credit END), 4)
  FROM public.ledger_effective_lines l
  JOIN public.mgmt_account_map m ON m.account_code = l.account_code
   AND m.mgmt_class IN ('revenue','direct_cost','overhead','finance','zakat')
  WHERE NOT l.is_opening AND l.entry_date BETWEEN _from AND _to
  GROUP BY m.mgmt_class, coalesce(m.line_item, '')
  ORDER BY array_position(ARRAY['revenue','direct_cost','overhead','finance','zakat'], m.mgmt_class), 2
$$;

-- Gross per account: receivables and payables are never netted against each other. The current result row
-- is the income-statement classes accumulated to _to (the ledger's own year-end close is not replayed).
CREATE OR REPLACE FUNCTION public.ledger_balance_sheet(_to date)
RETURNS TABLE (mgmt_class text, line_item text, account_code text, account_name text, balance numeric)
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT coalesce(m.mgmt_class, 'unmapped'), coalesce(m.line_item, ''), a.code, a.name,
         round(CASE WHEN m.mgmt_class IN ('liability','equity') THEN -sum(l.debit - l.credit) ELSE sum(l.debit - l.credit) END, 4)
  FROM public.ledger_effective_lines l
  JOIN public.ledger_accounts a ON a.code = l.account_code
  LEFT JOIN public.mgmt_account_map m ON m.account_code = a.code
  WHERE (l.is_opening OR l.entry_date <= _to)
    AND (m.mgmt_class IS NULL OR m.mgmt_class IN ('asset','liability','equity'))
  GROUP BY m.mgmt_class, m.line_item, a.code, a.name
  HAVING abs(sum(l.debit - l.credit)) > 0.0001
  UNION ALL
  SELECT 'current_result', '', '', '',
         round(coalesce(sum(l.credit - l.debit), 0), 4)
  FROM public.ledger_effective_lines l
  JOIN public.mgmt_account_map m ON m.account_code = l.account_code AND m.mgmt_class IN ('revenue','direct_cost','overhead','finance','zakat')
  WHERE l.is_opening OR l.entry_date <= _to
  ORDER BY 1, 3
$$;

-- Balance-forward ageing: the open balance of each receivable (or payable) account is assigned to its most
-- recent increases first, so older items are what remain unpaid. Opening-balance lines count as the oldest.
CREATE OR REPLACE FUNCTION public.ledger_ageing(_as_of date, _kind text)
RETURNS TABLE (account_code text, account_name text, b_0_30 numeric, b_31_60 numeric, b_61_90 numeric, b_90_plus numeric, unapplied numeric, total numeric)
LANGUAGE sql STABLE SET search_path = public AS $$
  WITH cfg AS (SELECT CASE WHEN _kind = 'receivables' THEN 'asset' ELSE 'liability' END AS cls,
                      CASE WHEN _kind = 'receivables' THEN 1 ELSE -1 END AS sgn),
  ln AS (
    SELECT l.account_code, l.entry_date, l.is_opening, (l.debit - l.credit) * cfg.sgn AS signed
    FROM public.ledger_effective_lines l
    JOIN public.mgmt_account_map m ON m.account_code = l.account_code AND m.line_item = _kind
    JOIN cfg ON m.mgmt_class = cfg.cls
    WHERE l.is_opening OR l.entry_date <= _as_of),
  bal AS (SELECT account_code, sum(signed) AS b FROM ln GROUP BY 1),
  inc AS (SELECT account_code, entry_date, is_opening, sum(signed) AS amt FROM ln WHERE signed > 0 GROUP BY 1, 2, 3),
  ord AS (
    SELECT i.account_code, i.entry_date, i.is_opening, i.amt, b.b,
           coalesce(sum(i.amt) OVER (PARTITION BY i.account_code ORDER BY i.is_opening, i.entry_date DESC
                                     ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), 0) AS newer
    FROM inc i JOIN bal b USING (account_code) WHERE b.b > 0),
  rem AS (SELECT account_code, entry_date, is_opening, least(amt, greatest(b - newer, 0)) AS r FROM ord)
  SELECT a.code, a.name,
    coalesce(sum(r.r) FILTER (WHERE NOT r.is_opening AND _as_of - r.entry_date <= 30), 0),
    coalesce(sum(r.r) FILTER (WHERE NOT r.is_opening AND _as_of - r.entry_date BETWEEN 31 AND 60), 0),
    coalesce(sum(r.r) FILTER (WHERE NOT r.is_opening AND _as_of - r.entry_date BETWEEN 61 AND 90), 0),
    coalesce(sum(r.r) FILTER (WHERE r.is_opening OR _as_of - r.entry_date > 90), 0),
    least(b.b, 0), b.b
  FROM bal b JOIN public.ledger_accounts a ON a.code = b.account_code
  LEFT JOIN rem r ON r.account_code = b.account_code
  WHERE abs(b.b) > 0.0001
  GROUP BY a.code, a.name, b.b
  ORDER BY b.b DESC
$$;

-- Revenue and direct cost by cost centre. Lines nobody tagged are returned as one row with a NULL cost
-- centre: leaving them out would overstate the margin of every project.
CREATE OR REPLACE FUNCTION public.ledger_project_pl(_from date, _to date)
RETURNS TABLE (cost_center text, contract_id uuid, contract_name text, revenue numeric, direct_cost numeric,
               margin numeric, margin_pct numeric, line_count bigint, unreviewed bigint)
LANGUAGE sql STABLE SET search_path = public AS $$
  WITH x AS (
    SELECT l.cost_center,
           sum(l.credit - l.debit) FILTER (WHERE l.mgmt_class = 'revenue') AS revenue,
           sum(l.debit - l.credit) FILTER (WHERE l.mgmt_class = 'direct_cost') AS cost,
           count(*) AS n, count(*) FILTER (WHERE l.needs_review OR l.source = 'rule') AS unrev
    FROM public.ledger_allocatable l WHERE l.entry_date BETWEEN _from AND _to
    GROUP BY l.cost_center)
  SELECT x.cost_center, k.contract_id, c.contract_name,
         round(coalesce(x.revenue, 0), 4), round(coalesce(x.cost, 0), 4),
         round(coalesce(x.revenue, 0) - coalesce(x.cost, 0), 4),
         CASE WHEN coalesce(x.revenue, 0) > 0 THEN round((coalesce(x.revenue, 0) - coalesce(x.cost, 0)) / x.revenue * 100, 1) END,
         x.n, x.unrev
  FROM x
  LEFT JOIN public.ledger_cost_center_links k ON k.cost_center = x.cost_center
  LEFT JOIN public.contracts c ON c.id = k.contract_id
  ORDER BY x.cost_center NULLS LAST
$$;

CREATE OR REPLACE FUNCTION public.ledger_data_quality()
RETURNS TABLE (check_name text, severity text, n bigint, amount numeric, sample jsonb)
LANGUAGE sql STABLE SET search_path = public AS $$
  WITH eff AS (SELECT * FROM public.ledger_effective_lines),
  bal AS (SELECT l.account_code, sum(l.debit - l.credit) AS net FROM eff l GROUP BY 1),
  unmapped AS (SELECT DISTINCT l.account_code FROM eff l
               WHERE NOT EXISTS (SELECT 1 FROM public.mgmt_account_map m WHERE m.account_code = l.account_code)),
  unnatural AS (SELECT b.account_code FROM bal b JOIN public.mgmt_account_map m ON m.account_code = b.account_code
                WHERE (m.mgmt_class = 'asset' AND b.net < -0.01) OR (m.mgmt_class IN ('liability','equity') AND b.net > 0.01)),
  untagged AS (SELECT * FROM public.ledger_allocatable WHERE cost_center IS NULL),
  runs AS (SELECT period_from, period_to, tb_checked, lead(period_from) OVER (ORDER BY period_from) AS next_from
           FROM public.ledger_sync_runs WHERE status = 'accepted'),
  inv AS (SELECT substring(memo from 'فاتورة رقم\s*([0-9A-Za-z/-]+)') AS invoice, substring(memo from '(3[0-9]{14})') AS tax,
                 count(DISTINCT entry_no) AS entries
          FROM eff WHERE NOT is_opening GROUP BY 1, 2
          HAVING substring(memo from 'فاتورة رقم\s*([0-9A-Za-z/-]+)') IS NOT NULL
             AND substring(memo from '(3[0-9]{14})') IS NOT NULL AND count(DISTINCT entry_no) > 1)
  SELECT 'unmapped_accounts', 'warn', (SELECT count(*) FROM unmapped), NULL::numeric,
         coalesce((SELECT jsonb_agg(account_code) FROM (SELECT account_code FROM unmapped ORDER BY 1 LIMIT 20) u), '[]')
  UNION ALL SELECT 'unnatural_balance', 'warn', (SELECT count(*) FROM unnatural), NULL,
         coalesce((SELECT jsonb_agg(account_code) FROM (SELECT account_code FROM unnatural ORDER BY 1 LIMIT 20) u), '[]')
  UNION ALL SELECT 'untagged_revenue_cost_lines', 'warn', count(*), coalesce(sum(debit + credit), 0), '[]'::jsonb FROM untagged
  UNION ALL SELECT 'tags_awaiting_review', 'info', count(*), NULL, '[]'::jsonb FROM public.ledger_line_dims WHERE needs_review
  UNION ALL SELECT 'gap_between_runs', 'error', count(*), NULL, coalesce(jsonb_agg(period_to), '[]') FROM runs WHERE next_from > period_to + 1
  UNION ALL SELECT 'run_not_checked_against_tb', 'info', count(*), NULL, '[]'::jsonb FROM runs WHERE NOT tb_checked
  UNION ALL SELECT 'resource_error_memo', 'warn', count(*), coalesce(sum(debit + credit), 0), '[]'::jsonb FROM eff WHERE memo ILIKE '%RESOURCE ERROR%'
  UNION ALL SELECT 'duplicate_invoice', 'warn', (SELECT count(*) FROM inv), NULL,
         coalesce((SELECT jsonb_agg(invoice) FROM (SELECT invoice FROM inv ORDER BY 1 LIMIT 20) i), '[]')
$$;

REVOKE ALL ON FUNCTION public.mgmt_account_map_set_many(jsonb), public.ledger_dim_set(text[],text,text,text), public.ledger_dim_confirm(text[]),
  public.ledger_rule_add(text,text), public.ledger_rule_set_active(uuid,boolean), public.ledger_rules_apply(),
  public.ledger_cc_link_set(text,uuid), public.ledger_trial_balance(date,date), public.ledger_income_statement(date,date),
  public.ledger_balance_sheet(date), public.ledger_ageing(date,text), public.ledger_project_pl(date,date),
  public.ledger_data_quality() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mgmt_account_map_set_many(jsonb), public.ledger_dim_set(text[],text,text,text), public.ledger_dim_confirm(text[]),
  public.ledger_rule_add(text,text), public.ledger_rule_set_active(uuid,boolean), public.ledger_rules_apply(),
  public.ledger_cc_link_set(text,uuid), public.ledger_trial_balance(date,date), public.ledger_income_statement(date,date),
  public.ledger_balance_sheet(date), public.ledger_ageing(date,text), public.ledger_project_pl(date,date),
  public.ledger_data_quality() TO authenticated;
