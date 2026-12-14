-- RFQ pricer step 4: the screen's one call returns every line in chunk order,
-- with evidence where the book has it and none where it does not.
-- Test user UUIDs use the 7c prefix. Every session carries aal2.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', ('7c000000-0000-0000-0000-00000000000' || n)::uuid,
       'authenticated','authenticated','pbr-user' || n || '+test@phc-sa.com', now(),
       '{"provider":"email","providers":["email"]}','{}', now(), now()
  from generate_series(1,2) n;
update public.profiles set status = 'active' where id::text like '7c000000-%';
insert into public.user_roles (user_id, role) values
  ('7c000000-0000-0000-0000-000000000001','finance_manager'),
  ('7c000000-0000-0000-0000-000000000002','salesperson');

delete from public.price_book_lines;
insert into public.price_book_lines (id, tender_code, item_key, description, family, mount, illuminated,
  size_a_m, size_b_m, uom_class, supplier, quote_year, origin)
select ('7c10000' || n || '-0000-0000-0000-000000000001')::uuid, 'TT2600' || n, 'k', 'Room ID ' || n, 'identification',
       'wall', false, 0.3, 0.2, 'each', 'COSUN', 2026, 't'
  from generate_series(1,3) n;
insert into public.price_book_line_prices (line_id, source_path, rate_usd, rate_sar)
select ('7c10000' || n || '-0000-0000-0000-000000000001')::uuid, 'x.xlsx', 10 * n, 300
  from generate_series(1,3) n;

insert into public.opportunities (id, project_name, owner_id, created_by, sales_stage)
values ('7c200000-0000-0000-0000-000000000001','pbr-deal','7c000000-0000-0000-0000-000000000002','7c000000-0000-0000-0000-000000000002','rfq_received');
insert into public.boqs (id, related_opportunity_id, title) values ('7c300000-0000-0000-0000-000000000001','7c200000-0000-0000-0000-000000000001','pbr-boq');
insert into public.boq_revisions (id, boq_id, revision_number) values ('7c400000-0000-0000-0000-000000000001','7c300000-0000-0000-0000-000000000001',1);
insert into public.boq_lines (id, revision_id, line_number, sort_order, sign_type, description, dimensions, unit, quantity) values
  ('7c500000-0000-0000-0000-000000000002','7c400000-0000-0000-0000-000000000001',2,null,'ID-02','Room identification sign','300 x 200 mm','No.',10),
  ('7c500000-0000-0000-0000-000000000001','7c400000-0000-0000-0000-000000000001',1,null,'X-01','Bespoke sculpture',null,'LS',1);

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"7c000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}',true);

select is((select array_agg(boq_line_id order by line_position) from public.price_book_revision_bands('7c400000-0000-0000-0000-000000000001','2026-12-14')),
  array['7c500000-0000-0000-0000-000000000001','7c500000-0000-0000-0000-000000000002']::uuid[],
  'Lines come back in chunk order: sort_order, then line number');
select results_eq($$ select tenders, cost_low_sar, cost_mid_sar, cost_high_sar from public.price_book_revision_bands('7c400000-0000-0000-0000-000000000001','2026-12-14') where line_position = 2 $$,
  $$ values (3, 37.50::numeric, 75.00::numeric, 112.50::numeric) $$, 'A classified, sized line carries its band in SAR');
select is((select jsonb_array_length(comparables) from public.price_book_revision_bands('7c400000-0000-0000-0000-000000000001','2026-12-14') where line_position = 2), 3,
  'and its comparables, for the screen to show and cite');
select is((select (comparables -> 0 ->> 'cost_sar')::numeric from public.price_book_revision_bands('7c400000-0000-0000-0000-000000000001','2026-12-14') where line_position = 2), 37.50::numeric,
  'Each comparable''s cost is already in SAR at the dated rate');
select results_eq($$ select tenders, cost_mid_sar, comparables from public.price_book_revision_bands('7c400000-0000-0000-0000-000000000001','2026-12-14') where line_position = 1 $$,
  $$ values (0, null::numeric, '[]'::jsonb) $$, 'A line the book cannot classify gets no evidence, not a guess');

-- The deal's own salesperson reads the BOQ lines but not the price book: lines, no evidence.
select set_config('request.jwt.claims','{"sub":"7c000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select results_eq($$ select count(*)::int, sum(tenders)::int, bool_and(comparables = '[]'::jsonb)
                       from public.price_book_revision_bands('7c400000-0000-0000-0000-000000000001','2026-12-14') $$,
  $$ values (2, 0, true) $$, 'The deal''s salesperson sees the lines but no supplier-cost evidence');

reset role;
select * from finish();
rollback;
