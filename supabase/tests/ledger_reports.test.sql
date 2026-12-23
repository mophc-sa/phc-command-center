-- Phase 7-2/7-3 (20261223110000): allocation rules, statements, ageing, project P&L, data-quality checks.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;
SELECT no_plan();

INSERT INTO auth.users(id,email) VALUES
 ('b2000000-0000-4000-8000-000000000001','rep-fin@phc-sa.com'),
 ('b2000000-0000-4000-8000-000000000003','rep-rep@phc-sa.com');
UPDATE public.profiles SET status='active' WHERE id IN ('b2000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000003');
INSERT INTO public.user_roles(user_id,role) VALUES
 ('b2000000-0000-4000-8000-000000000001','finance_manager'),('b2000000-0000-4000-8000-000000000003','salesperson');
INSERT INTO public.opportunities(id,project_name,owner_id) VALUES ('b2000000-0000-4000-8000-0000000000a1','Rep opp','b2000000-0000-4000-8000-000000000001');
INSERT INTO public.contracts(id,opportunity_id,contract_name) VALUES ('b2000000-0000-4000-8000-0000000000c1','b2000000-0000-4000-8000-0000000000a1','Rep contract');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"b2000000-0000-4000-8000-000000000001","aal":"aal2"}',true);

SELECT public.ledger_accounts_upsert('[{"code":"1001","name":"صندوق"},{"code":"1101","name":"عميل"},{"code":"2201","name":"مورد"},
 {"code":"3001","name":"رأس مال"},{"code":"4001","name":"إيراد"},{"code":"5001","name":"تكلفة"},{"code":"5002","name":"عمومي"},{"code":"7001","name":"غير مربوط"}]'::jsonb);
SELECT public.mgmt_account_map_set('1001','asset','cash');
SELECT public.mgmt_account_map_set('1101','asset','receivables');
SELECT public.mgmt_account_map_set('2201','liability','payables');
SELECT public.mgmt_account_map_set('3001','equity','capital');
SELECT public.mgmt_account_map_set('4001','revenue','sales');
SELECT public.mgmt_account_map_set('5001','direct_cost','materials');
SELECT public.mgmt_account_map_set('5002','overhead','admin');
SELECT public.ledger_accounts_upsert('[{"code":"7002","name":"بلا حركة"}]'::jsonb);
SELECT is(public.mgmt_account_map_set_many('[{"code":"5001","class":"revenue","line_item":"x"},{"code":"7002","class":"overhead","line_item":"misc"},{"code":"NOPE","class":"overhead"}]'::jsonb), 1,
          'the suggested map fills only unmapped, existing accounts');
SELECT is((SELECT mgmt_class FROM public.mgmt_account_map WHERE account_code='5001'), 'direct_cost', 'a choice already made is never overwritten');
SELECT is((SELECT mgmt_class FROM public.mgmt_account_map WHERE account_code='7002'), 'overhead', 'the gap was filled');
SELECT throws_ok($$SELECT public.mgmt_account_map_set_many('[{"code":"7002","class":"nonsense"}]'::jsonb)$$, '23514', NULL, 'a bad class is refused');

SELECT is((public.ledger_sync_submit('q1.xlsx','2025-01-01','2025-03-31', $j$[
 {"line_key":"O1","entry_date":null,"entry_no":null,"doc":"","account_code":"1001","debit":1000,"credit":0,"memo":"الرصيد السابق","is_opening":true},
 {"line_key":"O2","entry_date":null,"entry_no":null,"doc":"","account_code":"3001","debit":0,"credit":1000,"memo":"الرصيد السابق","is_opening":true},
 {"line_key":"e1a","entry_date":"2025-01-10","entry_no":1,"doc":"s","account_code":"1101","debit":100,"credit":0,"memo":"فاتورة مبيعات مشروع ألف","is_opening":false},
 {"line_key":"e1b","entry_date":"2025-01-10","entry_no":1,"doc":"s","account_code":"4001","debit":0,"credit":100,"memo":"فاتورة مبيعات مشروع ألف","is_opening":false},
 {"line_key":"e2a","entry_date":"2025-01-25","entry_no":2,"doc":"s","account_code":"1101","debit":50,"credit":0,"memo":"فاتورة مبيعات","is_opening":false},
 {"line_key":"e2b","entry_date":"2025-01-25","entry_no":2,"doc":"s","account_code":"4001","debit":0,"credit":50,"memo":"فاتورة مبيعات","is_opening":false},
 {"line_key":"e3a","entry_date":"2025-01-28","entry_no":3,"doc":"r","account_code":"1001","debit":60,"credit":0,"memo":"تحصيل","is_opening":false},
 {"line_key":"e3b","entry_date":"2025-01-28","entry_no":3,"doc":"r","account_code":"1101","debit":0,"credit":60,"memo":"تحصيل","is_opening":false},
 {"line_key":"e4a","entry_date":"2025-02-01","entry_no":4,"doc":"p","account_code":"5001","debit":30,"credit":0,"memo":"توريد حديد فاتورة رقم 77 رقم ضريبي 300000000000003","is_opening":false},
 {"line_key":"e4b","entry_date":"2025-02-01","entry_no":4,"doc":"p","account_code":"2201","debit":0,"credit":30,"memo":"توريد حديد فاتورة رقم 77 رقم ضريبي 300000000000003","is_opening":false},
 {"line_key":"e5a","entry_date":"2025-02-02","entry_no":5,"doc":"p","account_code":"5001","debit":30,"credit":0,"memo":"توريد حديد فاتورة رقم 77 رقم ضريبي 300000000000003","is_opening":false},
 {"line_key":"e5b","entry_date":"2025-02-02","entry_no":5,"doc":"p","account_code":"2201","debit":0,"credit":30,"memo":"توريد حديد فاتورة رقم 77 رقم ضريبي 300000000000003","is_opening":false},
 {"line_key":"e6a","entry_date":"2025-02-10","entry_no":6,"doc":"j","account_code":"5002","debit":20,"credit":0,"memo":"إيجار","is_opening":false},
 {"line_key":"e6b","entry_date":"2025-02-10","entry_no":6,"doc":"j","account_code":"1001","debit":0,"credit":20,"memo":"إيجار","is_opening":false},
 {"line_key":"e7a","entry_date":"2025-03-01","entry_no":7,"doc":"p","account_code":"5001","debit":5,"credit":0,"memo":"alpha beta","is_opening":false},
 {"line_key":"e7b","entry_date":"2025-03-01","entry_no":7,"doc":"p","account_code":"2201","debit":0,"credit":5,"memo":"alpha beta","is_opening":false},
 {"line_key":"e8a","entry_date":"2025-03-02","entry_no":8,"doc":"j","account_code":"7001","debit":1,"credit":0,"memo":"RESOURCE ERROR","is_opening":false},
 {"line_key":"e8b","entry_date":"2025-03-02","entry_no":8,"doc":"j","account_code":"1001","debit":0,"credit":1,"memo":"RESOURCE ERROR","is_opening":false}
]$j$::jsonb))->>'accepted', 'true', 'the quarter loads');

-- ---- statements ----
SELECT is((SELECT amount FROM public.ledger_income_statement('2025-01-01','2025-03-31') WHERE mgmt_class='revenue'), 150::numeric, 'revenue');
SELECT is((SELECT amount FROM public.ledger_income_statement('2025-01-01','2025-03-31') WHERE mgmt_class='direct_cost'), 65::numeric, 'direct cost');
SELECT is((SELECT amount FROM public.ledger_income_statement('2025-01-01','2025-03-31') WHERE mgmt_class='overhead'), 20::numeric, 'overhead');
SELECT is((SELECT amount FROM public.ledger_income_statement('2025-02-01','2025-02-28') WHERE mgmt_class='revenue'), NULL, 'a month without revenue has no revenue row');

SELECT is((SELECT opening FROM public.ledger_trial_balance('2025-02-01','2025-03-31') WHERE account_code='1101'), 90::numeric, 'opening of a later period = earlier activity');
SELECT is((SELECT period_debit FROM public.ledger_trial_balance('2025-02-01','2025-03-31') WHERE account_code='5001'), 65::numeric, 'period debit');
SELECT is((SELECT sum(closing) FROM public.ledger_trial_balance('2025-01-01','2025-03-31')), 0::numeric, 'the trial balance nets to zero');

SELECT is((SELECT sum(balance) FILTER (WHERE mgmt_class IN ('asset','unmapped')) - sum(balance) FILTER (WHERE mgmt_class IN ('liability','equity','current_result'))
           FROM public.ledger_balance_sheet('2025-03-31')), 0::numeric, 'assets = liabilities + equity + current result');
SELECT is((SELECT balance FROM public.ledger_balance_sheet('2025-03-31') WHERE account_code='2201'), 65::numeric, 'payables shown gross, not netted');

-- ---- ageing (balance-forward, newest first) ----
SELECT results_eq($$SELECT b_0_30, b_31_60, b_61_90, b_90_plus, total FROM public.ledger_ageing('2025-03-20','receivables')$$,
                  $$VALUES (0::numeric, 50::numeric, 40::numeric, 0::numeric, 90::numeric)$$, 'receivables age to the unpaid newest-first split');
SELECT results_eq($$SELECT b_0_30, b_31_60, total FROM public.ledger_ageing('2025-03-20','payables')$$,
                  $$VALUES (5::numeric, 60::numeric, 65::numeric)$$, 'payables age');

-- ---- allocation ----
SELECT is((SELECT count(*)::int FROM public.ledger_allocatable WHERE cost_center IS NULL), 5, 'five revenue/cost lines start untagged');
SELECT is(public.ledger_dim_set(ARRAY['e1b','e2b','e4a'], 'CC1', 'مشروع ألف', NULL), 3, 'three lines tagged by hand');
SELECT throws_ok($$SELECT public.ledger_dim_set(ARRAY['e1a'],'bad code!',NULL,NULL)$$, '23514', NULL, 'a malformed cost-centre code is refused');
SELECT is((SELECT count(*)::int FROM public.ledger_line_dims WHERE line_key='e1a'), 0, 'balance-sheet lines are not taggable by accident');

SELECT results_eq($$SELECT cost_center, revenue, direct_cost, margin FROM public.ledger_project_pl('2025-01-01','2025-03-31') ORDER BY cost_center NULLS LAST$$,
                  $$VALUES ('CC1'::text, 150::numeric, 30::numeric, 120::numeric), (NULL::text, 0::numeric, 35::numeric, -35::numeric)$$,
                  'untagged cost stays visible as its own row');

SELECT lives_ok($$SELECT public.ledger_rule_add('توريد حديد','CC1')$$, 'rule added');
SELECT lives_ok($$SELECT public.ledger_rule_add('alpha','CC4')$$, 'second rule');
SELECT lives_ok($$SELECT public.ledger_rule_add('beta','CC5')$$, 'third rule');
SELECT throws_ok($$SELECT public.ledger_rule_add('  توريد حديد ','CC2')$$, '23505', NULL, 'the same wording cannot point two ways');
SELECT is(public.ledger_rules_apply(), 1, 'one line matched exactly one cost centre');
SELECT is((SELECT count(*)::int FROM public.ledger_line_dims WHERE line_key='e7a'), 0, 'a line two rules disagree on is left alone');
SELECT is((SELECT source FROM public.ledger_line_dims WHERE line_key='e5a'), 'rule', 'rule-made tags are marked');
SELECT is((SELECT unreviewed FROM public.ledger_project_pl('2025-01-01','2025-03-31') WHERE cost_center='CC1'), 1::bigint, 'the rule-made tag is counted as unreviewed');
SELECT is(public.ledger_rules_apply(), 0, 'applying again changes nothing');

SELECT lives_ok($$SELECT public.ledger_cc_link_set('CC1','b2000000-0000-4000-8000-0000000000c1')$$, 'cost centre linked to a contract');
SELECT is((SELECT contract_name FROM public.ledger_project_pl('2025-01-01','2025-03-31') WHERE cost_center='CC1'), 'Rep contract', 'the project report names the contract');

-- ---- data quality ----
SELECT is((SELECT n FROM public.ledger_data_quality() WHERE check_name='unmapped_accounts'), 1::bigint, 'the unmapped account is reported');
SELECT is((SELECT n FROM public.ledger_data_quality() WHERE check_name='duplicate_invoice'), 1::bigint, 'the same invoice and tax number twice is reported');
SELECT is((SELECT n FROM public.ledger_data_quality() WHERE check_name='resource_error_memo'), 2::bigint, 'RESOURCE ERROR memos are counted');
SELECT is((SELECT n FROM public.ledger_data_quality() WHERE check_name='untagged_revenue_cost_lines'), 1::bigint, 'untagged lines remaining');

-- ---- edit and delete (20261223140000) ----
SELECT set_config('t.rid', public.ledger_rule_add('حذف تجريبي','CC7')::text, true);
SELECT lives_ok(format($$SELECT public.ledger_rule_update('%s','حذف معدل','CC8')$$, current_setting('t.rid')), 'a rule can be edited');
SELECT is((SELECT cost_center FROM public.ledger_alloc_rules WHERE id = current_setting('t.rid')::uuid), 'CC8', 'the edit is stored');
SELECT lives_ok(format($$SELECT public.ledger_rule_delete('%s')$$, current_setting('t.rid')), 'a rule can be deleted');
SELECT is((SELECT count(*)::int FROM public.ledger_alloc_rules WHERE id = current_setting('t.rid')::uuid), 0, 'the rule is gone');
SELECT throws_ok($$SELECT public.ledger_rule_delete('00000000-0000-4000-8000-000000000000')$$, '23514', NULL, 'deleting an unknown rule says so');
SELECT is(public.ledger_dim_clear(ARRAY['e5a']), 1, 'a tag can be removed');
SELECT is((SELECT count(*)::int FROM public.ledger_line_dims WHERE line_key='e5a'), 0, 'the line is untagged again');
SELECT throws_ok($$SELECT public.ledger_dim_clear(ARRAY[]::text[])$$, '23514', NULL, 'clearing needs at least one line');
SELECT public.ledger_accounts_upsert('[{"code":"ZZ1","name":"مؤقت"}]'::jsonb);
SELECT public.mgmt_account_map_set('ZZ1','asset','tmp');
SELECT lives_ok($$SELECT public.mgmt_account_map_clear('ZZ1')$$, 'a class can be cleared');
SELECT is((SELECT count(*)::int FROM public.mgmt_account_map WHERE account_code='ZZ1'), 0, 'the class is gone');
SELECT lives_ok($$SELECT public.ledger_account_delete('ZZ1')$$, 'an unused account can be deleted');
SELECT throws_ok($$SELECT public.ledger_account_delete('4001')$$, '23514', NULL, 'an account with postings cannot be deleted');

-- ---- not for everyone ----
SELECT set_config('request.jwt.claims','{"sub":"b2000000-0000-4000-8000-000000000003","aal":"aal2"}',true);
SELECT is((SELECT count(*)::int FROM public.ledger_trial_balance('2025-01-01','2025-03-31')), 0, 'a salesperson gets no statement rows');
SELECT is((SELECT count(*)::int FROM public.ledger_allocatable), 0, 'a salesperson sees no lines');
SELECT throws_ok($$SELECT public.ledger_dim_set(ARRAY['e1b'],'CC9',NULL,NULL)$$, '42501', NULL, 'a salesperson cannot tag');
SELECT throws_ok($$SELECT public.ledger_rules_apply()$$, '42501', NULL, 'a salesperson cannot run rules');
SELECT throws_ok($$SELECT public.ledger_dim_clear(ARRAY['e1b'])$$, '42501', NULL, 'a salesperson cannot clear tags');
SELECT throws_ok($$SELECT public.ledger_account_delete('ZZ1')$$, '42501', NULL, 'a salesperson cannot delete an account');

SELECT * FROM finish();
ROLLBACK;
