-- Every public table carries the restrictive session boundary (supplier_isolation_sweep, supplier_accounts):
-- a signed-in supplier session reaches no row of the finance mirror, whatever the permissive policies say.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['ai_user_preferences','budget_lines','budget_versions','ledger_accounts','ledger_alloc_rules',
    'ledger_cost_center_links','ledger_journal_lines','ledger_line_dims','ledger_period_locks','ledger_sync_runs',
    'ledger_tb_balances','mgmt_account_map'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS audit_session_boundary ON public.%I', t);
    EXECUTE format($p$CREATE POLICY audit_session_boundary ON public.%I AS RESTRICTIVE FOR ALL TO authenticated
      USING ((SELECT public.has_app_access(auth.uid()))) WITH CHECK ((SELECT public.has_app_access(auth.uid())))$p$, t);
  END LOOP;
END $$;
