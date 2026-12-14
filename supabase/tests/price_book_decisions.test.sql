-- RFQ pricer step 5: approving a file's price keeps each line's figures and band;
-- the scoreboard and the promotion rule read them; a failure never blocks approval.
-- Fixture: pricing_review.test.sql's worked example (selling 53200.00, cost 39900.00),
-- line 2 made a sized identification sign the book can compare.
-- Users: 1 rep (deal owner), 2 estimation + finance (Zayed), 3 GM (Kalas). 8d prefix, aal2.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', ('8d000000-0000-0000-0000-00000000000' || n)::uuid,
       'authenticated','authenticated','pbd-user' || n || '+test@phc-sa.com', now(),
       '{"provider":"email","providers":["email"]}','{}', now(), now()
  from generate_series(1,3) n;
update public.profiles set status = 'active' where id::text like '8d000000-%';
insert into public.user_roles (user_id, role) values
  ('8d000000-0000-0000-0000-000000000001','salesperson'),
  ('8d000000-0000-0000-0000-000000000002','estimation_manager'),
  ('8d000000-0000-0000-0000-000000000002','finance_manager'),
  ('8d000000-0000-0000-0000-000000000003','general_manager');

update public.logistics_rates set value = 12000 where key = 'container_rate';
update public.logistics_rates set value = 5     where key = 'customs_pct';
update public.logistics_rates set value = 500   where key = 'clearing_fee';
update public.logistics_rates set value = 5000  where key = 'delivery_riyadh';
update public.logistics_rates set value = 10    where key = 'install_fallback_pct';
update public.logistics_rates set value = 25    where key = 'default_margin_pct';
insert into public.installation_rates (install_type, base_rate, effective_from) values ('pylon', 1000, current_date - 1);
insert into public.vendors (id, name) values ('8d100000-0000-0000-0000-000000000001','pbd-vendor');

-- Three past tenders of a suspended 0.3 x 0.2 m identification sign: band 37.50-75.00-112.50 SAR.
delete from public.price_book_lines;
insert into public.price_book_lines (id, tender_code, item_key, description, family, mount, illuminated,
  size_a_m, size_b_m, uom_class, supplier, quote_year, origin)
select ('8d10000' || n || '-0000-0000-0000-000000000002')::uuid, 'TD2600' || n, 'k', 'Room ID ' || n, 'identification',
       'suspended', false, 0.3, 0.2, 'each', 'COSUN', extract(year from current_date)::int, 't'
  from generate_series(1,3) n;
insert into public.price_book_line_prices (line_id, source_path, rate_usd, rate_sar)
select ('8d10000' || n || '-0000-0000-0000-000000000002')::uuid, 'x.xlsx', 10 * n, 300
  from generate_series(1,3) n;

insert into public.opportunities (id, project_name, owner_id, created_by, sales_stage)
values ('8d200001-0000-0000-0000-000000000001','pbd-deal','8d000000-0000-0000-0000-000000000001','8d000000-0000-0000-0000-000000000001','rfq_received');
insert into public.boqs (id, related_opportunity_id, title) values ('8d400001-0000-0000-0000-000000000001','8d200001-0000-0000-0000-000000000001','pbd-boq');
insert into public.boq_revisions (id, boq_id, revision_number) values ('8d500001-0000-0000-0000-000000000001','8d400001-0000-0000-0000-000000000001',1);
insert into public.boq_lines (id, revision_id, line_number, sign_type, description, dimensions, unit, quantity, install_type, has_screen) values
  ('8d510001-0000-0000-0000-000000000001','8d500001-0000-0000-0000-000000000001',1,'Pylon P1',null,null,'No.',2,'pylon',false),
  ('8d510002-0000-0000-0000-000000000001','8d500001-0000-0000-0000-000000000001',2,'ID-02','Room identification sign','300 x 200 mm','No.',4,'ceiling',true);
insert into public.supplier_quotes (id, boq_revision_id, vendor_id, currency, status) values
  ('8d520001-0000-0000-0000-000000000001','8d500001-0000-0000-0000-000000000001','8d100000-0000-0000-0000-000000000001','SAR','responses_received');
insert into public.supplier_quote_lines (supplier_quote_id, boq_line_id, unit_cost, quantity, line_cost, unit_cost_with_screen) values
  ('8d520001-0000-0000-0000-000000000001','8d510001-0000-0000-0000-000000000001',5000,2,10000,null),
  ('8d520001-0000-0000-0000-000000000001','8d510002-0000-0000-0000-000000000001',1000,4,4000,1500);
update public.boq_revisions set frozen_at = now(), frozen_by = '8d000000-0000-0000-0000-000000000002', status = 'verified'
 where id = '8d500001-0000-0000-0000-000000000001';
insert into public.pricing_files (id, opportunity_id, state, boq_revision_id) values
  ('8d600001-0000-0000-0000-000000000001','8d200001-0000-0000-0000-000000000001','selling_build','8d500001-0000-0000-0000-000000000001');
insert into public.pricing_file_inputs (file_id, containers, delivery, clearing, overhead_pct)
values ('8d600001-0000-0000-0000-000000000001', 1, 'riyadh', true, 0);
insert into public.pricing_extras_catalog (id, code, name_en, name_ar, unit, default_rate) values
  ('8d900001-0000-0000-0000-000000000001','pbd_crane','Crane','رافعة','lump',3000);
insert into public.pricing_file_extras (file_id, catalog_id, quantity, rate, status, decided_at)
values ('8d600001-0000-0000-0000-000000000001','8d900001-0000-0000-0000-000000000001',1,3000,'accepted',now());

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"8d000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}',true);
select is((public.pricing_file_build_price('8d600001-0000-0000-0000-000000000001'))->>'total_selling', '53200.00',
  'fixture: Kalas builds the worked example');
select lives_ok($$select public.pricing_file_propose('8d600001-0000-0000-0000-000000000001', 53200, 39900)$$,
  'fixture: Kalas proposes');
reset role;
select is((select count(*)::int from public.price_book_decisions), 0, 'Nothing is kept at Propose');

-- A capture failure (no FX rate decided) only warns: the approval goes through.
-- Run in a subtransaction undone at the end, so the real approval below starts clean.
create function pg_temp.approve_without_fx() returns text language plpgsql as $$
begin
  begin
    alter table public.price_book_fx_rates disable trigger user;
    delete from public.price_book_fx_rates;
    perform set_config('request.jwt.claims','{"sub":"8d000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
    perform public.pricing_file_review('8d600001-0000-0000-0000-000000000001','approve');
    raise exception using errcode = 'P0099', message =
      (select state::text from public.pricing_files where id = '8d600001-0000-0000-0000-000000000001')
      || ':' || (select count(*) from public.price_book_decisions);
  exception when sqlstate 'P0099' then return sqlerrm;
  end;
end $$;
select is(pg_temp.approve_without_fx(), 'approved:0', 'Without an FX rate the approval still goes through, nothing kept');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"8d000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select lives_ok($$select public.pricing_file_review('8d600001-0000-0000-0000-000000000001','approve')$$, 'Finance approves');
reset role;

select is((select count(*)::int from public.price_book_decisions where file_id = '8d600001-0000-0000-0000-000000000001'), 2,
  'Approval keeps one row per line');
select results_eq($$ select supplier_unit_sar, tenders, cost_low_sar, cost_mid_sar, cost_high_sar, family
                       from public.price_book_decisions where boq_line_id = '8d510002-0000-0000-0000-000000000001' $$,
  $$ values (1500.00::numeric, 3, 37.50::numeric, 75.00::numeric, 112.50::numeric, 'identification'::text) $$,
  'The compared line keeps the supplier unit (screen price chosen) and the band shown');
select results_eq($$ select d.selling_unit_sar from public.price_book_decisions d
                       where d.boq_line_id = '8d510001-0000-0000-0000-000000000001' $$,
  $$ select round(pl.built_selling_price / 2, 2) from public.pricing_file_lines pl
       where pl.boq_line_id = '8d510001-0000-0000-0000-000000000001' $$,
  'Kalas''s unit selling price is the built line price per unit');
select is((select tenders from public.price_book_decisions where boq_line_id = '8d510001-0000-0000-0000-000000000001'), 0,
  'A line with no evidence is kept with no band');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"8d000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select results_eq($$ select lines, banded, cost_inside_pct, within_15_pct, median_bias_pct
                       from public.price_book_scoreboard() where family = 'identification' $$,
  $$ values (1::bigint, 1::bigint, 0.0::numeric, 0.0::numeric, 1900.0::numeric) $$,
  'The scoreboard: one banded line, outside the band, supplier 19x the middle');
select is((select promoted from public.price_book_promotion() where family = 'identification'), false,
  'One line from one deal does not promote a family');

select set_config('request.jwt.claims','{"sub":"8d000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}',true);
select is((select count(*)::int from public.price_book_scoreboard()) + (select count(*)::int from public.price_book_decisions), 0,
  'The deal''s salesperson sees no decisions and an empty scoreboard');
reset role;

select * from finish();
rollback;
