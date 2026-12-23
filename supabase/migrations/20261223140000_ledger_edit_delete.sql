-- =============================================================================
-- Edit and delete for the finance tables that could only add: wording rules,
-- tags, management classes, accounts and draft budgets. Same rights as adding
-- (finance only); nothing here touches an uploaded journal line.
-- =============================================================================
CREATE OR REPLACE FUNCTION public.ledger_rule_update(_id uuid, _match_text text, _cost_center text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.can_write_ledger(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed. | غير مسموح.' USING ERRCODE = '42501';
  END IF;
  UPDATE public.ledger_alloc_rules SET match_text = btrim(_match_text), cost_center = _cost_center WHERE id = _id;
  IF NOT FOUND THEN RAISE EXCEPTION 'No such rule. | القاعدة غير موجودة.' USING ERRCODE = '23514'; END IF;
END $$;

-- Tags the rule already made stay (they are the user's to review); they just no longer point at the rule.
CREATE OR REPLACE FUNCTION public.ledger_rule_delete(_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.can_write_ledger(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed. | غير مسموح.' USING ERRCODE = '42501';
  END IF;
  UPDATE public.ledger_line_dims SET rule_id = NULL WHERE rule_id = _id;
  DELETE FROM public.ledger_alloc_rules WHERE id = _id;
  IF NOT FOUND THEN RAISE EXCEPTION 'No such rule. | القاعدة غير موجودة.' USING ERRCODE = '23514'; END IF;
END $$;

-- Removes tags: the lines go back to "untagged" and show again in the project report's untagged row.
CREATE OR REPLACE FUNCTION public.ledger_dim_clear(_line_keys text[]) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n int;
BEGIN
  IF NOT public.can_write_ledger(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed. | غير مسموح.' USING ERRCODE = '42501';
  END IF;
  IF _line_keys IS NULL OR cardinality(_line_keys) = 0 OR cardinality(_line_keys) > 500 THEN
    RAISE EXCEPTION 'Choose 1..500 lines. | اختر من 1 إلى 500 سطر.' USING ERRCODE = '23514';
  END IF;
  DELETE FROM public.ledger_line_dims WHERE line_key = ANY (_line_keys);
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION public.mgmt_account_map_clear(_code text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.can_write_ledger(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed. | غير مسموح.' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.mgmt_account_map WHERE account_code = _code;
END $$;

-- An account can go only while nothing depends on it: no child, no journal line, no trial-balance line.
CREATE OR REPLACE FUNCTION public.ledger_account_delete(_code text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.can_write_ledger(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed. | غير مسموح.' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (SELECT 1 FROM public.ledger_accounts WHERE parent_code = _code)
     OR EXISTS (SELECT 1 FROM public.ledger_journal_lines WHERE account_code = _code)
     OR EXISTS (SELECT 1 FROM public.ledger_tb_balances WHERE account_code = _code) THEN
    RAISE EXCEPTION 'This account has children or postings and cannot be deleted. | للحساب فروع أو حركة فلا يُحذف.' USING ERRCODE = '23514';
  END IF;
  DELETE FROM public.ledger_accounts WHERE code = _code;
  IF NOT FOUND THEN RAISE EXCEPTION 'No such account. | الحساب غير موجود.' USING ERRCODE = '23514'; END IF;
END $$;

-- A draft nobody submitted can be thrown away; a submitted or approved budget never is.
CREATE OR REPLACE FUNCTION public.budget_version_delete(_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v public.budget_versions;
BEGIN
  IF NOT public.can_write_ledger(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed. | غير مسموح.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v FROM public.budget_versions WHERE id = _id FOR UPDATE;
  IF NOT FOUND OR v.status <> 'draft' THEN
    RAISE EXCEPTION 'Only a draft can be deleted. | المسودة فقط تُحذف.' USING ERRCODE = '23514';
  END IF;
  DELETE FROM public.budget_versions WHERE id = _id;
END $$;

REVOKE ALL ON FUNCTION public.ledger_rule_update(uuid,text,text), public.ledger_rule_delete(uuid), public.ledger_dim_clear(text[]),
  public.mgmt_account_map_clear(text), public.ledger_account_delete(text), public.budget_version_delete(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ledger_rule_update(uuid,text,text), public.ledger_rule_delete(uuid), public.ledger_dim_clear(text[]),
  public.mgmt_account_map_clear(text), public.ledger_account_delete(text), public.budget_version_delete(uuid) TO authenticated;
