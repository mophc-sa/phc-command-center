-- Daily 10: score gate, build, rollover, one-tap close, who sees what, summary.
-- Users (9d prefix): 1 bd_manager (Marie's role, gets a list), 2 salesperson (gets a list),
-- 3 salesperson without a list. Leads are entered as user 1, the way the sheet import runs.
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', ('9d000000-0000-0000-0000-00000000000' || n)::uuid,
       'authenticated','authenticated','td10-user' || n || '+test@phc-sa.com', now(),
       '{"provider":"email","providers":["email"]}','{}', now(), now()
  from generate_series(1,3) n;
update public.profiles set status = 'active' where id::text like '9d000000-%';
insert into public.user_roles (user_id, role) values
  ('9d000000-0000-0000-0000-000000000001','bd_manager'),
  ('9d000000-0000-0000-0000-000000000002','salesperson'),
  ('9d000000-0000-0000-0000-000000000003','salesperson');
delete from public.target_daily_owners;
insert into public.target_daily_owners (owner_id) values
  ('9d000000-0000-0000-0000-000000000001'), ('9d000000-0000-0000-0000-000000000002');

insert into public.companies (id, name, company_type, extra_data) values
  ('9d100000-0000-0000-0000-000000000001','td10 Won Contractor','main_contractor','{"target_tier":"A"}'),
  ('9d100000-0000-0000-0000-000000000002','td10 New Contractor','main_contractor','{}'),
  ('9d100000-0000-0000-0000-000000000003','td10 Blocked','do_not_target','{}');
insert into public.opportunities (id, project_name, owner_id, created_by, sales_stage, company_id)
values ('9d200000-0000-0000-0000-000000000001','td10 past win','9d000000-0000-0000-0000-000000000001',
        '9d000000-0000-0000-0000-000000000001','won','9d100000-0000-0000-0000-000000000001');

select set_config('request.jwt.claims','{"sub":"9d000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
-- Special leads for owner 1
insert into public.leads (id, source, project_name, location, owner_id, company_id, project_stage_estimate, extra_data) values
  ('9d300000-0000-0000-0000-000000000001','import','td10 Fit-out tower','Riyadh','9d000000-0000-0000-0000-000000000001',
   '9d100000-0000-0000-0000-000000000001','mep_finishing','{"contract_value":"2000000000"}'),
  ('9d300000-0000-0000-0000-000000000002','import','td10 Done mall','Riyadh','9d000000-0000-0000-0000-000000000001',
   '9d100000-0000-0000-0000-000000000002',null,'{"completion":{"value":"98"}}'),
  ('9d300000-0000-0000-0000-000000000003','import','td10 Early park','Riyadh','9d000000-0000-0000-0000-000000000001',
   '9d100000-0000-0000-0000-000000000002','design_development','{}'),
  ('9d300000-0000-0000-0000-000000000004','import','td10 Unknown site','Jeddah','9d000000-0000-0000-0000-000000000001',
   null,null,'{}'),
  ('9d300000-0000-0000-0000-000000000005','import','td10 Blocked co','Riyadh','9d000000-0000-0000-0000-000000000001',
   '9d100000-0000-0000-0000-000000000003','structure','{}');
-- Twelve ordinary eligible leads for owner 1 (structure stage, buyer named in text)
insert into public.leads (id, source, project_name, location, owner_id, main_contractor_guess, project_stage_estimate)
select ('9d31' || lpad(n::text, 4, '0') || '-0000-0000-0000-000000000001')::uuid, 'import', 'td10 Plain ' || n, 'Dammam',
       '9d000000-0000-0000-0000-000000000001', 'td10 Builder ' || n, 'structure'
  from generate_series(1,12) n;
-- One eligible lead for owner 2, and one for owner 2 whose company was called last week
insert into public.leads (id, source, project_name, location, owner_id, company_id, project_stage_estimate) values
  ('9d320000-0000-0000-0000-000000000001','import','td10 Faisal site','Khobar','9d000000-0000-0000-0000-000000000002',
   null,'under_construction'),
  ('9d320000-0000-0000-0000-000000000002','import','td10 Recently called','Khobar','9d000000-0000-0000-0000-000000000002',
   '9d100000-0000-0000-0000-000000000002','under_construction');
-- A lead nobody has reviewed yet (the research agent's 'detected'): same strong profile as the top lead.
insert into public.leads (id, source, project_name, location, owner_id, company_id, project_stage_estimate) values
  ('9d330000-0000-0000-0000-000000000001','import','td10 Unreviewed find','Riyadh','9d000000-0000-0000-0000-000000000001',
   '9d100000-0000-0000-0000-000000000001','mep_finishing');
reset role;
-- Every other lead has been looked at by a person, as the sheet import's are ('research').
update public.leads set lead_stage = 'research' where id::text like '9d3%' and id <> '9d330000-0000-0000-0000-000000000001';
insert into public.activities (activity_type, status, occurred_at, company_id, owner_id)
values ('call','logged', now() - interval '3 days','9d100000-0000-0000-0000-000000000002','9d000000-0000-0000-0000-000000000002');

-- ── score ──
select is((select score from public.target_priority('9d300000-0000-0000-0000-000000000001')), 82,
  'Late-stage lead with a past win, tier A and a giga contract: 35+15+12+10+10');
select is((select parts->>'won_before' from public.target_priority('9d300000-0000-0000-0000-000000000001')), 'true',
  'The score says why: won before');
select is((select hold_reason from public.target_priority('9d300000-0000-0000-0000-000000000002')), 'completed',
  'A project over 95% complete is held out');
select is((select hold_reason from public.target_priority('9d300000-0000-0000-0000-000000000003')), 'too_early',
  'A project still in design is parked');
select results_eq($$select score, confidence, eligible from public.target_priority('9d300000-0000-0000-0000-000000000004')$$,
  $$values (0, 'low'::text, true)$$, 'An unknown stage scores nothing and says so, but stays eligible');
select is((select hold_reason from public.target_priority('9d300000-0000-0000-0000-000000000005')), 'do_not_target',
  'A do-not-target company is held out');

-- ── build ──
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"9d000000-0000-0000-0000-000000000002","role":"authenticated"}',true);
select throws_ok($$select public.target_daily_build()$$, '42501', null, 'A salesperson cannot build the lists');
reset role;
select set_config('request.jwt.claims', '', true);  -- the cron job runs with no user

select is(public.target_daily_build(public.riyadh_date(now())), 11, 'Build fills 10 for owner 1 and 1 for owner 2');
select is(public.target_daily_build(public.riyadh_date(now())), 0, 'A second build the same day adds nothing');
select is((select lead_id::text from public.target_daily_picks
            where owner_id = '9d000000-0000-0000-0000-000000000001' and rank = 1),
  '9d300000-0000-0000-0000-000000000001', 'The highest score is first');
select is((select count(*)::int from public.target_daily_picks where lead_id in
            ('9d300000-0000-0000-0000-000000000002','9d300000-0000-0000-0000-000000000003',
             '9d300000-0000-0000-0000-000000000005')), 0, 'Held leads are never picked');
select is((select count(*)::int from public.target_daily_picks where lead_id = '9d330000-0000-0000-0000-000000000001'), 0,
  'A lead no person has reviewed yet is never picked');
select is((select count(*)::int from public.target_daily_picks where lead_id = '9d320000-0000-0000-0000-000000000002'),
  0, 'A company called in the last 14 days is not picked');

-- ── who sees what ──
select set_config('td10.top_pick', (select id::text from public.target_daily_picks
  where owner_id = '9d000000-0000-0000-0000-000000000001' and rank = 1), true);
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"9d000000-0000-0000-0000-000000000002","role":"authenticated"}',true);
select is((select count(*)::int from public.target_daily_picks), 1, 'A salesperson sees only their own picks');
select is((select count(*)::int from public.target_daily_list('9d000000-0000-0000-0000-000000000001')), 0,
  'and cannot read another rep''s list');
select throws_ok(format($$select public.target_pick_close(%L, 'spoke', null, current_date + 3)$$,
  current_setting('td10.top_pick')),
  '42501', null, 'nor close another rep''s pick');

-- ── close ──
select set_config('request.jwt.claims','{"sub":"9d000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
select is((select count(*)::int from public.target_daily_list()), 10, 'Owner 1 sees ten');
select throws_ok(format($$select public.target_pick_close(%L, 'spoke', null, null)$$,
  (select id from public.target_daily_picks where owner_id = '9d000000-0000-0000-0000-000000000001' and rank = 1)),
  '23514', null, 'Closing needs the next date');
select lives_ok(format($$select public.target_pick_close(%L, 'meeting_booked', 'Site visit Sunday', public.riyadh_date(now()) + 7)$$,
  (select id from public.target_daily_picks where owner_id = '9d000000-0000-0000-0000-000000000001' and rank = 1)),
  'One tap closes a pick');
reset role;
select is((select count(*)::int from public.activities
            where company_id = '9d100000-0000-0000-0000-000000000001' and summary like 'Daily 10 ·%meeting_booked%'),
  1, 'Closing logs an activity on the company');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"9d000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
select throws_ok(format($$select public.target_pick_close(%L, 'spoke', null, public.riyadh_date(now()) + 3)$$,
  (select id from public.target_daily_picks where owner_id = '9d000000-0000-0000-0000-000000000001' and rank = 1)),
  '23514', null, 'A second tap does not close it twice');
reset role;

-- ── next day: open picks stay, one new fills the gap, the closed lead is not re-picked ──
select is(public.target_daily_build(public.riyadh_date(now()) + 1), 1, 'Next day adds only what was closed');
select results_eq($$select list_size, rolled from public.target_daily_runs
                     where owner_id = '9d000000-0000-0000-0000-000000000001' and run_date = public.riyadh_date(now()) + 1$$,
  $$values (10, 9)$$, 'The run records 9 carried over and a list of 10');
select is((select count(*)::int from public.target_daily_picks where lead_id = '9d300000-0000-0000-0000-000000000001'),
  1, 'A lead closed today is not picked again tomorrow');

select results_eq($$select list_size, closed_that_day, meetings from public.target_daily_summary(public.riyadh_date(now()), public.riyadh_date(now()))
                     where owner_id = '9d000000-0000-0000-0000-000000000001'$$,
  $$values (10, 1, 1)$$, 'Summary: one of ten closed, one meeting');

select * from finish();
rollback;
