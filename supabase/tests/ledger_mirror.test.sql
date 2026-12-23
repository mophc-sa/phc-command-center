-- Phase 7-0/7-1 ledger mirror (20261223100000): who may touch it, and what the sync refuses.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;
SELECT no_plan();

INSERT INTO auth.users(id,email) VALUES
 ('b1000000-0000-4000-8000-000000000001','ledger-fin@phc-sa.com'),
 ('b1000000-0000-4000-8000-000000000002','ledger-gm@phc-sa.com'),
 ('b1000000-0000-4000-8000-000000000003','ledger-rep@phc-sa.com');
UPDATE public.profiles SET status='active' WHERE id IN
 ('b1000000-0000-4000-8000-000000000001','b1000000-0000-4000-8000-000000000002','b1000000-0000-4000-8000-000000000003');
INSERT INTO public.user_roles(user_id,role) VALUES
 ('b1000000-0000-4000-8000-000000000001','finance_manager'),
 ('b1000000-0000-4000-8000-000000000002','general_manager'),
 ('b1000000-0000-4000-8000-000000000003','salesperson');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"b1000000-0000-4000-8000-000000000001","aal":"aal2"}',true);

SELECT is(public.ledger_accounts_upsert('[{"code":"1","name":"أصول"},{"code":"5001","name":"مصروف","parent_code":"5"},{"code":"5","name":"مصروفات"},{"code":"2201","name":"مورد"}]'::jsonb), 4, 'tree loads in any order');
SELECT is((SELECT parent_code FROM public.ledger_accounts WHERE code='5001'), '5', 'parent applied after all rows exist');
SELECT lives_ok($$SELECT public.mgmt_account_map_set('5001','direct_cost','تكلفة مباشرة')$$, 'finance sets the management map');
SELECT throws_ok($$SELECT public.mgmt_account_map_set('5001','nonsense','x')$$, '23514', NULL, 'unknown management class refused');

-- one balanced entry + opening balance
CREATE TEMP TABLE good AS SELECT $j$[
 {"line_key":"10|d|5001|100|0|1","entry_date":"2025-01-08","entry_no":10,"doc":"d","account_code":"5001","debit":100,"credit":0,"memo":"m","is_opening":false},
 {"line_key":"10|d|2201|0|100|1","entry_date":"2025-01-08","entry_no":10,"doc":"d","account_code":"2201","debit":0,"credit":100,"memo":"m","is_opening":false},
 {"line_key":"OPEN|x|1|50|0|1","entry_date":null,"entry_no":null,"doc":"","account_code":"1","debit":50,"credit":0,"memo":"الرصيد السابق","is_opening":true},
 {"line_key":"OPEN|x|2201|0|50|1","entry_date":null,"entry_no":null,"doc":"","account_code":"2201","debit":0,"credit":50,"memo":"الرصيد السابق","is_opening":true}
]$j$::jsonb AS j;
GRANT SELECT ON good TO authenticated;

SELECT is((public.ledger_sync_submit('jan.xlsx','2025-01-01','2025-01-31',(SELECT j FROM good)))->>'accepted', 'true', 'balanced file is accepted');
SELECT is((SELECT count(*)::int FROM public.ledger_current_lines), 4, 'accepted lines are readable by finance');

-- ---- rejections are recorded, never half-loaded ----
SELECT is((public.ledger_sync_submit('x.xlsx','2025-03-01','2025-03-31', $j$[
 {"line_key":"a","entry_date":"2025-03-02","entry_no":1,"doc":"d","account_code":"5001","debit":10,"credit":0,"memo":"","is_opening":false},
 {"line_key":"b","entry_date":"2025-03-02","entry_no":1,"doc":"d","account_code":"2201","debit":0,"credit":9,"memo":"","is_opening":false}]$j$::jsonb))->'reasons'->0->>'rule',
 'period_unbalanced', 'unbalanced period is refused');
SELECT is((SELECT count(*)::int FROM public.ledger_sync_runs WHERE status='rejected'), 1, 'the rejection is on record');
SELECT is((SELECT count(*)::int FROM public.ledger_journal_lines l JOIN public.ledger_sync_runs r ON r.id=l.run_id WHERE r.status='rejected'), 0, 'a rejected run holds no lines');

SELECT ok((public.ledger_sync_submit('x.xlsx','2025-03-01','2025-03-31', $j$[
 {"line_key":"a","entry_date":"2025-03-02","entry_no":1,"doc":"d","account_code":"9999","debit":10,"credit":0,"memo":"","is_opening":false},
 {"line_key":"b","entry_date":"2025-03-02","entry_no":1,"doc":"d","account_code":"2201","debit":0,"credit":10,"memo":"","is_opening":false}]$j$::jsonb))::text LIKE '%unknown_accounts%',
 'an account missing from the tree is refused');

-- two entries balanced as a pair but not each by itself
SELECT ok((public.ledger_sync_submit('x.xlsx','2025-03-01','2025-03-31', $j$[
 {"line_key":"a","entry_date":"2025-03-02","entry_no":1,"doc":"d","account_code":"5001","debit":10,"credit":0,"memo":"","is_opening":false},
 {"line_key":"b","entry_date":"2025-03-02","entry_no":2,"doc":"d","account_code":"2201","debit":0,"credit":10,"memo":"","is_opening":false}]$j$::jsonb))::text LIKE '%entry_unbalanced%',
 'every entry must balance by itself');

SELECT throws_ok($$SELECT public.ledger_sync_submit('x.xlsx','2025-03-01','2025-03-31','[{"line_key":"a","account_code":"5001","debit":-1,"credit":0}]'::jsonb)$$, '23514', NULL, 'malformed line raises');

-- a different period that overlaps the accepted one would double count
SELECT ok((public.ledger_sync_submit('x.xlsx','2025-01-15','2025-01-25', $j$[
 {"line_key":"a","entry_date":"2025-01-20","entry_no":3,"doc":"d","account_code":"5001","debit":5,"credit":0,"memo":"","is_opening":false},
 {"line_key":"b","entry_date":"2025-01-20","entry_no":3,"doc":"d","account_code":"2201","debit":0,"credit":5,"memo":"","is_opening":false}]$j$::jsonb))::text LIKE '%period_overlap%',
 'an overlapping different period is refused');

-- ---- re-import of the same period replaces it; a tag follows an edited amount and returns to review ----
RESET ROLE;
INSERT INTO public.ledger_line_dims(line_key, entry_no, doc, account_code, project_code, set_by)
VALUES ('10|d|5001|100|0|1', 10, 'd', '5001', 'P-1', 'b1000000-0000-4000-8000-000000000001');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"b1000000-0000-4000-8000-000000000001","aal":"aal2"}',true);

SELECT is((public.ledger_sync_submit('jan2.xlsx','2025-01-01','2025-01-31', $j$[
 {"line_key":"10|d|5001|120|0|1","entry_date":"2025-01-08","entry_no":10,"doc":"d","account_code":"5001","debit":120,"credit":0,"memo":"m","is_opening":false},
 {"line_key":"10|d|2201|0|120|1","entry_date":"2025-01-08","entry_no":10,"doc":"d","account_code":"2201","debit":0,"credit":120,"memo":"m","is_opening":false}]$j$::jsonb))#>>'{diff,changed}',
 '2', 're-import pairs the edited lines');
SELECT is((SELECT count(*)::int FROM public.ledger_sync_runs WHERE status='superseded'), 1, 'the replaced run is superseded');
SELECT is((SELECT sum(debit)::int FROM public.ledger_current_lines), 120, 'reports read only the new run');
SELECT is((SELECT line_key || '/' || needs_review FROM public.ledger_line_dims), '10|d|5001|120|0|1/true', 'the tag moved to the edited line and awaits review');

-- ---- trial balance ----
SELECT is((public.ledger_tb_load('2025-01-31', '[{"code":"5001","debit":120,"credit":0},{"code":"2201","debit":0,"credit":120}]'::jsonb))->>'accepted', 'true', 'balanced TB loads');
SELECT is((public.ledger_tb_load('2025-02-28', '[{"code":"5001","debit":1,"credit":0}]'::jsonb))->>'reason', 'tb_unbalanced', 'unbalanced TB refused');

SELECT is((public.ledger_sync_submit('jan2b.xlsx','2025-01-01','2025-01-31', $j$[
 {"line_key":"10|d|5001|130|0|1","entry_date":"2025-01-08","entry_no":10,"doc":"d","account_code":"5001","debit":130,"credit":0,"memo":"m","is_opening":false},
 {"line_key":"10|d|2201|0|130|1","entry_date":"2025-01-08","entry_no":10,"doc":"d","account_code":"2201","debit":0,"credit":130,"memo":"m","is_opening":false}]$j$::jsonb))->'reasons'->0->>'rule',
 'tb_mismatch', 'a file that disagrees with the loaded trial balance is refused');
SELECT is((public.ledger_sync_submit('jan2c.xlsx','2025-01-01','2025-01-31', $j$[
 {"line_key":"10|d|5001|120|0|1","entry_date":"2025-01-08","entry_no":10,"doc":"d","account_code":"5001","debit":120,"credit":0,"memo":"m","is_opening":false},
 {"line_key":"10|d|2201|0|120|1","entry_date":"2025-01-08","entry_no":10,"doc":"d","account_code":"2201","debit":0,"credit":120,"memo":"m","is_opening":false}]$j$::jsonb))->>'tb_checked',
 'true', 'a file that matches the trial balance is accepted and marked checked');
SELECT is((SELECT count(*)::int FROM public.ledger_sync_runs WHERE status='accepted'), 1, 'one accepted run per covered period');

-- ---- locks ----
SELECT lives_ok($$SELECT public.ledger_period_lock('2025-01-15')$$, 'finance locks a month');
SELECT ok((public.ledger_sync_submit('jan3.xlsx','2025-01-01','2025-01-31', $j$[
 {"line_key":"10|d|5001|120|0|1","entry_date":"2025-01-08","entry_no":10,"doc":"d","account_code":"5001","debit":120,"credit":0,"memo":"m","is_opening":false},
 {"line_key":"10|d|2201|0|120|1","entry_date":"2025-01-08","entry_no":10,"doc":"d","account_code":"2201","debit":0,"credit":120,"memo":"m","is_opening":false}]$j$::jsonb))::text LIKE '%period_locked%',
 'a locked month is not replaced');
SELECT throws_ok($$SELECT public.ledger_period_reopen('2025-01-01','because the auditor asked')$$, '42501', NULL, 'finance cannot reopen');

SELECT set_config('request.jwt.claims','{"sub":"b1000000-0000-4000-8000-000000000002","aal":"aal2"}',true);
SELECT throws_ok($$SELECT public.ledger_period_reopen('2025-01-01','no')$$, '23514', NULL, 'reopen needs a real reason');
SELECT lives_ok($$SELECT public.ledger_period_reopen('2025-01-01','auditor adjustment 2025-01')$$, 'the GM reopens with a reason');
SELECT is((SELECT count(*)::int FROM public.ledger_current_lines), 2, 'the GM can read the mirror');
SELECT throws_ok($$SELECT public.ledger_sync_submit('x.xlsx','2025-03-01','2025-03-31','[]'::jsonb)$$, '42501', NULL, 'the GM does not load files: Ahmed owns it');

-- ---- everyone else ----
SELECT set_config('request.jwt.claims','{"sub":"b1000000-0000-4000-8000-000000000003","aal":"aal2"}',true);
SELECT is((SELECT count(*)::int FROM public.ledger_journal_lines), 0, 'a salesperson reads nothing');
SELECT is((SELECT count(*)::int FROM public.ledger_sync_runs), 0, 'a salesperson sees no runs');
SELECT throws_ok($$SELECT public.ledger_sync_submit('x.xlsx','2025-03-01','2025-03-31','[]'::jsonb)$$, '42501', NULL, 'a salesperson cannot submit');
SELECT throws_ok($$INSERT INTO public.ledger_accounts(code,name) VALUES ('7','x')$$, '42501', NULL, 'no direct table writes');

SELECT * FROM finish();
ROLLBACK;
