-- Phase 7-0/7-1: analytical mirror of the Al-Awael ledger (finance plan, 2026-12-22).
-- Al-Awael stays the only official ledger. Nothing here posts anything back to it.
--   * ledger_accounts / mgmt_account_map: Al-Awael's account tree untouched + the management mapping on top.
--   * ledger_sync_runs / ledger_journal_lines: each uploaded journal file, accepted only when it reconciles.
--   * ledger_tb_balances: the closed trial balance a sync is checked against (when one is loaded for the period).
--   * ledger_line_dims: Ahmed's project / cost-centre tags. Keyed by line_key so they survive a re-import.
--   * ledger_period_locks: a closed month is not replaced without the GM reopening it with a reason.
-- Writes go through the SECURITY DEFINER functions below only; tables are read-only to the app.

-- ============ 1. Who ============
CREATE OR REPLACE FUNCTION public.can_read_ledger(_uid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(
    public.has_role(_uid, 'finance_manager'::public.app_role)
    OR public.has_role(_uid, 'general_manager'::public.app_role)
    OR public.has_role(_uid, 'managing_director'::public.app_role)
    OR public.has_role(_uid, 'ceo'::public.app_role), false)
$$;

CREATE OR REPLACE FUNCTION public.can_write_ledger(_uid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(public.has_role(_uid, 'finance_manager'::public.app_role), false)
$$;

CREATE OR REPLACE FUNCTION public.can_reopen_ledger_period(_uid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(public.has_role(_uid, 'general_manager'::public.app_role)
               OR public.has_role(_uid, 'managing_director'::public.app_role)
               OR public.has_role(_uid, 'ceo'::public.app_role), false)
$$;

-- ============ 2. Tables ============
CREATE TABLE public.ledger_accounts (
  code        text PRIMARY KEY CHECK (code ~ '^[0-9A-Za-z.-]{1,20}$'),
  name        text NOT NULL CHECK (length(btrim(name)) > 0),
  parent_code text REFERENCES public.ledger_accounts(code),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.mgmt_account_map (
  account_code text PRIMARY KEY REFERENCES public.ledger_accounts(code) ON DELETE CASCADE,
  mgmt_class   text NOT NULL CHECK (mgmt_class IN
                 ('revenue','direct_cost','overhead','finance','zakat','asset','liability','equity')),
  line_item    text,
  updated_by   uuid REFERENCES auth.users(id),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.ledger_sync_runs (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name      text NOT NULL,
  period_from    date NOT NULL,
  period_to      date NOT NULL CHECK (period_to >= period_from),
  status         text NOT NULL CHECK (status IN ('accepted','rejected','superseded')),
  line_count     int  NOT NULL DEFAULT 0,
  period_debit   numeric(18,4) NOT NULL DEFAULT 0,
  period_credit  numeric(18,4) NOT NULL DEFAULT 0,
  opening_debit  numeric(18,4) NOT NULL DEFAULT 0,
  opening_credit numeric(18,4) NOT NULL DEFAULT 0,
  tb_checked     boolean NOT NULL DEFAULT false,
  diff_new       int NOT NULL DEFAULT 0,
  diff_removed   int NOT NULL DEFAULT 0,
  diff_changed   int NOT NULL DEFAULT 0,
  reject_reasons jsonb,
  created_by     uuid NOT NULL REFERENCES auth.users(id),
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.ledger_journal_lines (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id       uuid NOT NULL REFERENCES public.ledger_sync_runs(id) ON DELETE CASCADE,
  line_key     text NOT NULL,
  entry_date   date,
  entry_no     int,
  doc          text NOT NULL DEFAULT '',
  account_code text NOT NULL REFERENCES public.ledger_accounts(code),
  debit        numeric(18,4) NOT NULL CHECK (debit >= 0),
  credit       numeric(18,4) NOT NULL CHECK (credit >= 0),
  memo         text NOT NULL DEFAULT '',
  is_opening   boolean NOT NULL DEFAULT false,
  UNIQUE (run_id, line_key),
  CHECK (NOT (debit > 0 AND credit > 0))
);
CREATE INDEX ledger_journal_lines_account ON public.ledger_journal_lines (account_code);
CREATE INDEX ledger_journal_lines_date ON public.ledger_journal_lines (entry_date);

CREATE TABLE public.ledger_tb_balances (
  period_end   date NOT NULL,
  account_code text NOT NULL REFERENCES public.ledger_accounts(code),
  debit        numeric(18,4) NOT NULL CHECK (debit >= 0),
  credit       numeric(18,4) NOT NULL CHECK (credit >= 0),
  PRIMARY KEY (period_end, account_code)
);

CREATE TABLE public.ledger_line_dims (
  line_key     text PRIMARY KEY,
  entry_no     int,
  doc          text NOT NULL DEFAULT '',
  account_code text NOT NULL,
  project_code text,
  cost_center  text,
  party        text,
  needs_review boolean NOT NULL DEFAULT false,
  source       text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','rule')),
  rule_id      uuid,
  set_by       uuid REFERENCES auth.users(id),
  set_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.ledger_period_locks (
  month         date PRIMARY KEY CHECK (month = date_trunc('month', month)::date),
  locked        boolean NOT NULL DEFAULT true,
  locked_by     uuid REFERENCES auth.users(id),
  locked_at     timestamptz NOT NULL DEFAULT now(),
  reopened_by   uuid REFERENCES auth.users(id),
  reopened_at   timestamptz,
  reopen_reason text
);

-- ============ 3. Read-only to the app ============
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['ledger_accounts','mgmt_account_map','ledger_sync_runs','ledger_journal_lines',
                           'ledger_tb_balances','ledger_line_dims','ledger_period_locks'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', t);
    EXECUTE format('CREATE POLICY "ledger readers" ON public.%I FOR SELECT TO authenticated USING (public.can_read_ledger((SELECT auth.uid())))', t);
  END LOOP;
END $$;

-- What the reports read: only lines of the accepted run of each period.
CREATE VIEW public.ledger_current_lines WITH (security_invoker = true) AS
  SELECT l.* FROM public.ledger_journal_lines l
  JOIN public.ledger_sync_runs r ON r.id = l.run_id AND r.status = 'accepted';
REVOKE ALL ON public.ledger_current_lines FROM anon, authenticated;
GRANT SELECT ON public.ledger_current_lines TO authenticated;

-- ============ 4. Account tree + management map ============
CREATE OR REPLACE FUNCTION public.ledger_accounts_upsert(_rows jsonb) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n int := 0; r jsonb;
BEGIN
  IF NOT public.can_write_ledger(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed. | غير مسموح.' USING ERRCODE = '42501';
  END IF;
  IF _rows IS NULL OR jsonb_typeof(_rows) <> 'array' OR jsonb_array_length(_rows) > 5000 THEN
    RAISE EXCEPTION 'Rows must be an array of at most 5000. | الصفوف مصفوفة بحد أقصى 5000.' USING ERRCODE = '23514';
  END IF;
  -- parent_code is applied after all rows exist, so the file's order does not matter.
  FOR r IN SELECT * FROM jsonb_array_elements(_rows) LOOP
    INSERT INTO public.ledger_accounts (code, name) VALUES (r->>'code', r->>'name')
    ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, updated_at = now();
    n := n + 1;
  END LOOP;
  UPDATE public.ledger_accounts a SET parent_code = nullif(x.p, '')
  FROM (SELECT e->>'code' AS c, e->>'parent_code' AS p FROM jsonb_array_elements(_rows) e) x
  WHERE a.code = x.c AND x.p IS DISTINCT FROM a.parent_code AND (x.p IS NULL OR x.p = '' OR EXISTS
        (SELECT 1 FROM public.ledger_accounts WHERE code = x.p));
  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION public.mgmt_account_map_set(_account_code text, _class text, _line_item text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.can_write_ledger(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed. | غير مسموح.' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.mgmt_account_map (account_code, mgmt_class, line_item, updated_by)
  VALUES (_account_code, _class, nullif(btrim(_line_item), ''), auth.uid())
  ON CONFLICT (account_code) DO UPDATE
    SET mgmt_class = EXCLUDED.mgmt_class, line_item = EXCLUDED.line_item,
        updated_by = auth.uid(), updated_at = now();
END $$;

-- ============ 5. Trial balance ============
CREATE OR REPLACE FUNCTION public.ledger_tb_load(_period_end date, _rows jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE d numeric; c numeric; unknown text[];
BEGIN
  IF NOT public.can_write_ledger(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed. | غير مسموح.' USING ERRCODE = '42501';
  END IF;
  IF _rows IS NULL OR jsonb_typeof(_rows) <> 'array' OR jsonb_array_length(_rows) = 0 THEN
    RAISE EXCEPTION 'Rows must be a non-empty array. | الصفوف مصفوفة غير فارغة.' USING ERRCODE = '23514';
  END IF;
  SELECT coalesce(sum((e->>'debit')::numeric), 0), coalesce(sum((e->>'credit')::numeric), 0) INTO d, c
  FROM jsonb_array_elements(_rows) e;
  IF abs(d - c) > 0.01 THEN
    RETURN jsonb_build_object('accepted', false, 'reason', 'tb_unbalanced', 'debit', d, 'credit', c);
  END IF;
  SELECT array_agg(DISTINCT e->>'code') INTO unknown FROM jsonb_array_elements(_rows) e
  WHERE NOT EXISTS (SELECT 1 FROM public.ledger_accounts a WHERE a.code = e->>'code');
  IF unknown IS NOT NULL THEN
    RETURN jsonb_build_object('accepted', false, 'reason', 'unknown_accounts', 'codes', to_jsonb(unknown[1:50]));
  END IF;
  DELETE FROM public.ledger_tb_balances WHERE period_end = _period_end;
  INSERT INTO public.ledger_tb_balances (period_end, account_code, debit, credit)
  SELECT _period_end, e->>'code', (e->>'debit')::numeric, (e->>'credit')::numeric FROM jsonb_array_elements(_rows) e;
  RETURN jsonb_build_object('accepted', true, 'rows', jsonb_array_length(_rows), 'debit', d, 'credit', c);
END $$;

-- ============ 6. Period locks ============
CREATE OR REPLACE FUNCTION public.ledger_period_lock(_month date) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE m date := date_trunc('month', _month)::date;
BEGIN
  IF NOT public.can_write_ledger(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed. | غير مسموح.' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.ledger_period_locks (month, locked, locked_by) VALUES (m, true, auth.uid())
  ON CONFLICT (month) DO UPDATE SET locked = true, locked_by = auth.uid(), locked_at = now();
END $$;

CREATE OR REPLACE FUNCTION public.ledger_period_reopen(_month date, _reason text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE m date := date_trunc('month', _month)::date;
BEGIN
  IF NOT public.can_reopen_ledger_period(auth.uid()) THEN
    RAISE EXCEPTION 'Only the GM reopens a closed month. | إعادة فتح شهر مقفل للمدير العام فقط.' USING ERRCODE = '42501';
  END IF;
  IF length(btrim(coalesce(_reason, ''))) < 5 THEN
    RAISE EXCEPTION 'A reason is required. | السبب مطلوب.' USING ERRCODE = '23514';
  END IF;
  UPDATE public.ledger_period_locks
     SET locked = false, reopened_by = auth.uid(), reopened_at = now(), reopen_reason = btrim(_reason)
   WHERE month = m AND locked;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'That month is not locked. | هذا الشهر غير مقفل.' USING ERRCODE = '23514';
  END IF;
END $$;

-- ============ 7. The sync: server recomputes everything, accepts only if it reconciles ============
-- _lines: [{line_key, entry_date, entry_no, doc, account_code, debit, credit, memo, is_opening}]
-- The period is declared by the caller (the export's own date range), not guessed from the lines: a later,
-- longer export of the same open period then replaces the earlier ones it fully covers.
-- Each run carries its own opening-balance lines. A report that adds runs together must take the opening
-- lines of the earliest accepted run only (7-3), or the opening balance is counted once per run.
-- A business rejection RETURNS (and is recorded as a rejected run); only bad input or no right RAISEs.
CREATE OR REPLACE FUNCTION public.ledger_sync_submit(_file_name text, _period_from date, _period_to date, _lines jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  u uuid := auth.uid();
  pd numeric; pc numeric; od numeric; oc numeric; n int;
  p_from date := _period_from; p_to date := _period_to; run uuid := gen_random_uuid();
  reasons jsonb := '[]'::jsonb; bad text[]; tb_ok boolean := false; covered uuid[];
  d_new int := 0; d_removed int := 0; d_changed int := 0;
BEGIN
  IF NOT public.can_write_ledger(u) THEN
    RAISE EXCEPTION 'Not allowed. | غير مسموح.' USING ERRCODE = '42501';
  END IF;
  IF _lines IS NULL OR jsonb_typeof(_lines) <> 'array' OR jsonb_array_length(_lines) = 0
     OR jsonb_array_length(_lines) > 20000 THEN
    RAISE EXCEPTION 'Lines must be an array of 1..20000. | السطور مصفوفة من 1 إلى 20000.' USING ERRCODE = '23514';
  END IF;
  IF length(btrim(coalesce(_file_name, ''))) = 0 THEN
    RAISE EXCEPTION 'File name required. | اسم الملف مطلوب.' USING ERRCODE = '23514';
  END IF;
  IF _period_from IS NULL OR _period_to IS NULL OR _period_to < _period_from OR _period_to - _period_from > 400 THEN
    RAISE EXCEPTION 'A valid period (up to 400 days) is required. | الفترة مطلوبة (حتى 400 يوماً).' USING ERRCODE = '23514';
  END IF;

  DROP TABLE IF EXISTS _in, _gone, _fresh, _pair;
  CREATE TEMP TABLE _in ON COMMIT DROP AS
    SELECT e->>'line_key' AS line_key, nullif(e->>'entry_date','')::date AS entry_date,
           nullif(e->>'entry_no','')::int AS entry_no, coalesce(e->>'doc','') AS doc,
           e->>'account_code' AS account_code, (e->>'debit')::numeric AS debit, (e->>'credit')::numeric AS credit,
           coalesce(e->>'memo','') AS memo, coalesce((e->>'is_opening')::boolean, false) AS is_opening
    FROM jsonb_array_elements(_lines) e;

  IF EXISTS (SELECT 1 FROM _in WHERE line_key IS NULL OR account_code IS NULL OR debit IS NULL OR credit IS NULL
             OR debit < 0 OR credit < 0 OR (debit > 0 AND credit > 0)
             OR (NOT is_opening AND (entry_date IS NULL OR entry_no IS NULL)))
     OR (SELECT count(DISTINCT line_key) FROM _in) <> (SELECT count(*) FROM _in) THEN
    RAISE EXCEPTION 'Malformed lines. | سطور غير صالحة.' USING ERRCODE = '23514';
  END IF;

  SELECT count(*), coalesce(sum(debit) FILTER (WHERE NOT is_opening), 0), coalesce(sum(credit) FILTER (WHERE NOT is_opening), 0),
         coalesce(sum(debit) FILTER (WHERE is_opening), 0), coalesce(sum(credit) FILTER (WHERE is_opening), 0)
    INTO n, pd, pc, od, oc FROM _in;
  IF EXISTS (SELECT 1 FROM _in WHERE NOT is_opening AND entry_date NOT BETWEEN p_from AND p_to) THEN
    RAISE EXCEPTION 'A line is dated outside the declared period. | سطر بتاريخ خارج الفترة المعلنة.' USING ERRCODE = '23514';
  END IF;

  -- 1. the period balances, and so do the opening balances
  IF abs(pd - pc) > 0.01 THEN reasons := reasons || jsonb_build_object('rule','period_unbalanced','debit',pd,'credit',pc); END IF;
  IF abs(od - oc) > 0.01 THEN reasons := reasons || jsonb_build_object('rule','opening_unbalanced','debit',od,'credit',oc); END IF;
  -- 2. every entry balances by itself
  SELECT array_agg(entry_no::text ORDER BY entry_no) INTO bad FROM
    (SELECT entry_no FROM _in WHERE NOT is_opening GROUP BY entry_no HAVING abs(sum(debit) - sum(credit)) > 0.01 LIMIT 20) x;
  IF bad IS NOT NULL THEN reasons := reasons || jsonb_build_object('rule','entry_unbalanced','entries',to_jsonb(bad)); END IF;
  -- 3. every account is in the loaded tree
  SELECT array_agg(DISTINCT account_code) INTO bad FROM _in i
   WHERE NOT EXISTS (SELECT 1 FROM public.ledger_accounts a WHERE a.code = i.account_code);
  IF bad IS NOT NULL THEN reasons := reasons || jsonb_build_object('rule','unknown_accounts','codes',to_jsonb(bad[1:50])); END IF;
  -- 4. no closed month is touched
  SELECT array_agg(to_char(m, 'YYYY-MM')) INTO bad FROM
    (SELECT date_trunc('month', g)::date AS m FROM generate_series(p_from, p_to, interval '1 day') g GROUP BY 1) x
   WHERE EXISTS (SELECT 1 FROM public.ledger_period_locks k WHERE k.month = x.m AND k.locked);
  IF bad IS NOT NULL THEN reasons := reasons || jsonb_build_object('rule','period_locked','months',to_jsonb(bad)); END IF;
  -- 5. the file replaces the accepted runs it fully covers; a partial overlap would double count, so refuse it
  SELECT array_agg(id) INTO covered FROM public.ledger_sync_runs
   WHERE status = 'accepted' AND period_from >= p_from AND period_to <= p_to;
  IF EXISTS (SELECT 1 FROM public.ledger_sync_runs
        WHERE status = 'accepted' AND period_from <= p_to AND period_to >= p_from
          AND NOT (period_from >= p_from AND period_to <= p_to)) THEN
    reasons := reasons || jsonb_build_object('rule','period_overlap');
  END IF;
  -- 6. opening + period = the trial balance, when one is loaded for the period end
  IF EXISTS (SELECT 1 FROM public.ledger_tb_balances WHERE period_end = p_to) THEN
    SELECT array_agg(code) INTO bad FROM (
      SELECT coalesce(t.account_code, l.account_code) AS code
      FROM (SELECT account_code, sum(debit - credit) AS net FROM _in GROUP BY account_code) l
      FULL JOIN (SELECT account_code, debit - credit AS net FROM public.ledger_tb_balances WHERE period_end = p_to) t
        ON t.account_code = l.account_code
      WHERE abs(coalesce(l.net, 0) - coalesce(t.net, 0)) > 0.01
      ORDER BY 1 LIMIT 50) q;
    IF bad IS NOT NULL THEN reasons := reasons || jsonb_build_object('rule','tb_mismatch','codes',to_jsonb(bad)); ELSE tb_ok := true; END IF;
  END IF;

  IF jsonb_array_length(reasons) > 0 THEN
    INSERT INTO public.ledger_sync_runs (id, file_name, period_from, period_to, status, line_count,
        period_debit, period_credit, opening_debit, opening_credit, reject_reasons, created_by)
    VALUES (run, btrim(_file_name), p_from, p_to, 'rejected', n, pd, pc, od, oc, reasons, u);
    RETURN jsonb_build_object('accepted', false, 'run_id', run, 'reasons', reasons);
  END IF;

  INSERT INTO public.ledger_sync_runs (id, file_name, period_from, period_to, status, line_count,
      period_debit, period_credit, opening_debit, opening_credit, tb_checked, created_by)
  VALUES (run, btrim(_file_name), p_from, p_to, 'accepted', n, pd, pc, od, oc, tb_ok, u);
  INSERT INTO public.ledger_journal_lines (run_id, line_key, entry_date, entry_no, doc, account_code, debit, credit, memo, is_opening)
    SELECT run, line_key, entry_date, entry_no, doc, account_code, debit, credit, memo, is_opening FROM _in;

  IF covered IS NOT NULL THEN
    -- Key = entry + doc + account + amounts, so an edited amount shows as removed + new. Pair them (same entry,
    -- doc, account, exactly one of each) so the tag follows the line and goes back to review.
    CREATE TEMP TABLE _gone ON COMMIT DROP AS
      SELECT o.line_key, o.entry_no, o.doc, o.account_code FROM public.ledger_journal_lines o
      WHERE o.run_id = ANY (covered) AND NOT EXISTS (SELECT 1 FROM _in i WHERE i.line_key = o.line_key);
    CREATE TEMP TABLE _fresh ON COMMIT DROP AS
      SELECT i.line_key, i.entry_no, i.doc, i.account_code FROM _in i
      WHERE NOT EXISTS (SELECT 1 FROM public.ledger_journal_lines o WHERE o.run_id = ANY (covered) AND o.line_key = i.line_key);
    SELECT count(*) INTO d_new FROM _fresh;
    SELECT count(*) INTO d_removed FROM _gone;
    CREATE TEMP TABLE _pair ON COMMIT DROP AS
      SELECT g.line_key AS old_key, f.line_key AS new_key
      FROM _gone g JOIN _fresh f ON f.entry_no = g.entry_no AND f.doc = g.doc AND f.account_code = g.account_code
      WHERE (SELECT count(*) FROM _gone g2 WHERE g2.entry_no = g.entry_no AND g2.doc = g.doc AND g2.account_code = g.account_code) = 1
        AND (SELECT count(*) FROM _fresh f2 WHERE f2.entry_no = g.entry_no AND f2.doc = g.doc AND f2.account_code = g.account_code) = 1;
    SELECT count(*) INTO d_changed FROM _pair;
    UPDATE public.ledger_line_dims d SET line_key = p.new_key, needs_review = true FROM _pair p WHERE d.line_key = p.old_key;
    -- A tagged line that vanished and could not be paired also needs a human.
    UPDATE public.ledger_line_dims d SET needs_review = true FROM _gone g WHERE d.line_key = g.line_key;
    UPDATE public.ledger_sync_runs SET status = 'superseded' WHERE id = ANY (covered);
    UPDATE public.ledger_sync_runs SET diff_new = d_new, diff_removed = d_removed, diff_changed = d_changed WHERE id = run;
  END IF;

  RETURN jsonb_build_object('accepted', true, 'run_id', run, 'lines', n, 'tb_checked', tb_ok,
                            'diff', jsonb_build_object('new', d_new, 'removed', d_removed, 'changed', d_changed));
END $$;

REVOKE ALL ON FUNCTION public.ledger_accounts_upsert(jsonb), public.mgmt_account_map_set(text,text,text),
  public.ledger_tb_load(date,jsonb), public.ledger_period_lock(date), public.ledger_period_reopen(date,text),
  public.ledger_sync_submit(text,date,date,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ledger_accounts_upsert(jsonb), public.mgmt_account_map_set(text,text,text),
  public.ledger_tb_load(date,jsonb), public.ledger_period_lock(date), public.ledger_period_reopen(date,text),
  public.ledger_sync_submit(text,date,date,jsonb) TO authenticated;
