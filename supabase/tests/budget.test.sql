-- Phase 5-1 / 7-4 (20261223120000): the budget cycle and its comparison with the mirror.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;
SELECT no_plan();

INSERT INTO auth.users(id,email) VALUES
 ('b3000000-0000-4000-8000-000000000001','bud-fin@phc-sa.com'),
 ('b3000000-0000-4000-8000-000000000002','bud-gm@phc-sa.com'),
 ('b3000000-0000-4000-8000-000000000003','bud-rep@phc-sa.com'),
 ('b3000000-0000-4000-8000-000000000004','bud-both@phc-sa.com');
UPDATE public.profiles SET status='active' WHERE id IN (SELECT id FROM auth.users WHERE email LIKE 'bud-%');
INSERT INTO public.user_roles(user_id,role) VALUES
 ('b3000000-0000-4000-8000-000000000001','finance_manager'),('b3000000-0000-4000-8000-000000000002','general_manager'),
 ('b3000000-0000-4000-8000-000000000003','salesperson'),
 ('b3000000-0000-4000-8000-000000000004','finance_manager'),('b3000000-0000-4000-8000-000000000004','general_manager');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"b3000000-0000-4000-8000-000000000001","aal":"aal2"}',true);

-- a small ledger to compare against
SELECT public.ledger_accounts_upsert('[{"code":"4001","name":"إيراد"},{"code":"5001","name":"مواد"},{"code":"5002","name":"عمومي"},{"code":"1001","name":"صندوق"}]'::jsonb);
SELECT public.mgmt_account_map_set('4001','revenue','sales');
SELECT public.mgmt_account_map_set('5001','direct_cost','materials');
SELECT public.mgmt_account_map_set('5002','overhead','admin');
SELECT public.mgmt_account_map_set('1001','asset','cash');
SELECT is((public.ledger_sync_submit('y.xlsx','2025-01-01','2025-01-31', $j$[
 {"line_key":"a","entry_date":"2025-01-10","entry_no":1,"doc":"s","account_code":"1001","debit":900,"credit":0,"memo":"","is_opening":false},
 {"line_key":"b","entry_date":"2025-01-10","entry_no":1,"doc":"s","account_code":"4001","debit":0,"credit":900,"memo":"","is_opening":false},
 {"line_key":"c","entry_date":"2025-01-12","entry_no":2,"doc":"j","account_code":"5002","debit":350,"credit":0,"memo":"","is_opening":false},
 {"line_key":"d","entry_date":"2025-01-12","entry_no":2,"doc":"j","account_code":"5001","debit":40,"credit":0,"memo":"","is_opening":false},
 {"line_key":"e","entry_date":"2025-01-12","entry_no":2,"doc":"j","account_code":"1001","debit":0,"credit":390,"memo":"","is_opening":false}]$j$::jsonb))->>'accepted','true','a month of actuals is loaded');

-- ---- the cycle ----
SELECT throws_ok($$SELECT public.budget_version_create(2025,'revised','changing it')$$, '23514', NULL, 'a revision needs an approved original');
CREATE TEMP TABLE v AS SELECT public.budget_version_create(2025,'original',NULL) AS id;
GRANT SELECT ON v TO authenticated;
SELECT is(public.budget_lines_save((SELECT id FROM v), '[
 {"category":"revenue","line_item":"sales","month":"2025-01-01","amount":1000},
 {"category":"revenue","line_item":"sales","month":"2025-02-01","amount":1000},
 {"category":"overhead","line_item":"admin","month":"2025-01-01","amount":300},
 {"category":"capex","line_item":"equipment","month":"2025-03-01","amount":500}]'::jsonb), 4, 'lines are saved');
SELECT throws_ok($$SELECT public.budget_lines_save((SELECT id FROM v), '[{"category":"revenue","line_item":"sales","month":"2025-01-15","amount":1}]'::jsonb)$$, '23514', NULL, 'a month must be a first-of-month date');
SELECT throws_ok($$SELECT public.budget_lines_save((SELECT id FROM v), '[{"category":"revenue","line_item":"sales","month":"2026-01-01","amount":1}]'::jsonb)$$, '23514', NULL, 'a month outside the year is refused');
SELECT throws_ok($$SELECT public.budget_lines_save((SELECT id FROM v), '[{"category":"nonsense","line_item":"x","month":"2025-01-01","amount":1}]'::jsonb)$$, '23514', NULL, 'an unknown category is refused');
SELECT is((SELECT count(*)::int FROM public.budget_lines), 4, 'a refused save keeps the old lines');

SELECT lives_ok($$SELECT public.budget_submit((SELECT id FROM v))$$, 'finance submits');
SELECT throws_ok($$SELECT public.budget_lines_save((SELECT id FROM v), '[]'::jsonb)$$, '23514', NULL, 'a submitted budget is not edited');
SELECT throws_ok($$SELECT public.budget_approve((SELECT id FROM v))$$, '42501', NULL, 'finance cannot approve');

SELECT set_config('request.jwt.claims','{"sub":"b3000000-0000-4000-8000-000000000002","aal":"aal2"}',true);
SELECT throws_ok($$SELECT public.budget_return((SELECT id FROM v),'no')$$, '23514', NULL, 'return needs a real reason');
SELECT lives_ok($$SELECT public.budget_return((SELECT id FROM v),'overhead looks low')$$, 'the GM returns it');
SELECT is((SELECT status || '/' || return_reason FROM public.budget_versions), 'draft/overhead looks low', 'back to draft with the reason');

SELECT set_config('request.jwt.claims','{"sub":"b3000000-0000-4000-8000-000000000001","aal":"aal2"}',true);
SELECT lives_ok($$SELECT public.budget_submit((SELECT id FROM v))$$, 'resubmitted');
SELECT set_config('request.jwt.claims','{"sub":"b3000000-0000-4000-8000-000000000002","aal":"aal2"}',true);
SELECT lives_ok($$SELECT public.budget_approve((SELECT id FROM v))$$, 'the GM approves');
SELECT is((SELECT approved_by FROM public.budget_versions), 'b3000000-0000-4000-8000-000000000002'::uuid, 'who approved is recorded');

-- one approved original per year
SELECT set_config('request.jwt.claims','{"sub":"b3000000-0000-4000-8000-000000000001","aal":"aal2"}',true);
CREATE TEMP TABLE v2 AS SELECT public.budget_version_create(2025,'original',NULL) AS id;
GRANT SELECT ON v2 TO authenticated;
SELECT public.budget_lines_save((SELECT id FROM v2), '[{"category":"revenue","line_item":"sales","month":"2025-01-01","amount":1}]'::jsonb);
SELECT public.budget_submit((SELECT id FROM v2));
SELECT set_config('request.jwt.claims','{"sub":"b3000000-0000-4000-8000-000000000002","aal":"aal2"}',true);
SELECT throws_ok($$SELECT public.budget_approve((SELECT id FROM v2))$$, '23514', NULL, 'a second approved original for the year is refused');

-- the preparer never approves their own budget, even holding both roles
SELECT set_config('request.jwt.claims','{"sub":"b3000000-0000-4000-8000-000000000004","aal":"aal2"}',true);
CREATE TEMP TABLE v3 AS SELECT public.budget_version_create(2026,'original',NULL) AS id;
GRANT SELECT ON v3 TO authenticated;
SELECT public.budget_lines_save((SELECT id FROM v3), '[{"category":"revenue","line_item":"sales","month":"2026-01-01","amount":1}]'::jsonb);
SELECT public.budget_submit((SELECT id FROM v3));
SELECT throws_ok($$SELECT public.budget_approve((SELECT id FROM v3))$$, '42501', NULL, 'separation of duties: the preparer cannot approve');

-- ---- against the mirror ----
SELECT results_eq($$SELECT category, line_item, budget, actual, variance, variance_pct FROM public.budget_vs_actual((SELECT id FROM v),'2025-01-01','2025-01-31')$$,
  $$VALUES ('revenue'::text,'sales'::text,1000::numeric,900::numeric,-100::numeric,-10.0::numeric),
           ('direct_cost','materials',0::numeric,40::numeric,40::numeric,NULL::numeric),
           ('overhead','admin',300::numeric,350::numeric,50::numeric,16.7::numeric)$$,
  'January: budget, actual, variance, and the unbudgeted line shows with budget 0');
SELECT is((SELECT budget FROM public.budget_vs_actual((SELECT id FROM v),'2025-01-01','2025-03-31') WHERE category='revenue'), 2000::numeric, 'a longer range adds the months');
SELECT is((SELECT actual FROM public.budget_vs_actual((SELECT id FROM v),'2025-01-01','2025-03-31') WHERE category='capex'), NULL::numeric, 'capex has no ledger actual');

-- ---- delete a draft (20261223140000) ----
SELECT set_config('request.jwt.claims','{"sub":"b3000000-0000-4000-8000-000000000001","aal":"aal2"}',true);
SELECT set_config('t.draft', public.budget_version_create(2029,'original',NULL)::text, true);
SELECT lives_ok(format($$SELECT public.budget_version_delete('%s')$$, current_setting('t.draft')), 'a draft can be deleted');
SELECT is((SELECT count(*)::int FROM public.budget_versions WHERE id = current_setting('t.draft')::uuid), 0, 'the draft is gone');
SELECT throws_ok($$SELECT public.budget_version_delete((SELECT id FROM v))$$, '23514', NULL, 'an approved budget is never deleted');

-- ---- not for everyone ----
SELECT set_config('request.jwt.claims','{"sub":"b3000000-0000-4000-8000-000000000003","aal":"aal2"}',true);
SELECT is((SELECT count(*)::int FROM public.budget_versions), 0, 'a salesperson sees no budgets');
SELECT is((SELECT count(*)::int FROM public.budget_lines), 0, 'nor their lines');
SELECT throws_ok($$SELECT public.budget_version_create(2027,'original',NULL)$$, '42501', NULL, 'nor creates one');
SELECT throws_ok($$SELECT public.budget_version_delete((SELECT id FROM v))$$, '42501', NULL, 'nor deletes one');
SELECT throws_ok($$INSERT INTO public.budget_lines(version_id,category,line_item,month,amount) VALUES (gen_random_uuid(),'revenue','x','2025-01-01',1)$$, '42501', NULL, 'no direct writes');

SELECT * FROM finish();
ROLLBACK;
