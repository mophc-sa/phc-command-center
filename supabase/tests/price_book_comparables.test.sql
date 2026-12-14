-- RFQ pricer step 2: comparables are one per tender, inside the area window and the
-- age window, from the same family; the band is evidence, cited by row id.
-- Test user UUIDs use the 7d prefix. Every session carries aal2.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', ('7d000000-0000-0000-0000-00000000000' || n)::uuid,
       'authenticated','authenticated','pbc-user' || n || '+test@phc-sa.com', now(),
       '{"provider":"email","providers":["email"]}','{}', now(), now()
  from generate_series(1,2) n;
update public.profiles set status = 'active' where id::text like '7d000000-%';
insert into public.user_roles (user_id, role) values ('7d000000-0000-0000-0000-000000000001','finance_manager');
set local session_replication_role = replica;
insert into public.user_roles (user_id, role) values ('7d000000-0000-0000-0000-000000000002','supplier');
set local session_replication_role = origin;

-- Fresh book: only the fixture lines below.
delete from public.price_book_lines;

-- Target: wall identification sign, not lit, 0.3 x 0.2 = 0.06 m2.
insert into public.price_book_lines (id, tender_code, item_key, description, family, mount, illuminated,
  size_a_m, size_b_m, uom_class, supplier, quote_year, origin) values
  -- T1 two lines: the closer one in area must be the one picked
  ('7d100000-0000-0000-0000-000000000001','TT26001','a','Room ID','identification','wall',false,0.3,0.2,'each','COSUN',2026,'t'),
  ('7d100000-0000-0000-0000-000000000002','TT26001','b','Room ID big','identification','wall',false,0.3,0.23,'each','COSUN',2026,'t'),
  ('7d100000-0000-0000-0000-000000000003','TT25002','a','Door ID','identification','other',false,0.3,0.22,'each','COSUN',2025,'t'),
  ('7d100000-0000-0000-0000-000000000004','TT25003','a','Level ID','identification','wall',false,0.32,0.2,'each','COSUN',2025,'t'),
  -- each of these must be ignored
  ('7d100000-0000-0000-0000-000000000005','TT26004','a','Huge ID','identification','wall',false,0.6,0.4,'each','COSUN',2026,'t'),  -- area x4
  ('7d100000-0000-0000-0000-000000000006','TT22005','a','Old ID','identification','wall',false,0.3,0.2,'each','COSUN',2022,'t'),  -- stale
  ('7d100000-0000-0000-0000-000000000007','TT26006','a','Lit ID','identification','wall',true,0.3,0.2,'each','COSUN',2026,'t'),   -- lit
  ('7d100000-0000-0000-0000-000000000008','TT26007','a','Ceiling ID','identification','suspended',false,0.3,0.2,'each','COSUN',2026,'t'),
  ('7d100000-0000-0000-0000-000000000009','TT26008','a','Other supplier','identification','wall',false,0.3,0.2,'each','ACME',2026,'t'),
  ('7d100000-0000-0000-0000-000000000010','TT26009','a','Per m2','identification','wall',false,0.3,0.2,'m2','COSUN',2026,'t');
insert into public.price_book_line_prices (line_id, contractor, source_path, rate_usd, rate_sar)
select id, c, 'x.xlsx', r, s from (values
  ('7d100000-0000-0000-0000-000000000001'::uuid,'ACC',10::numeric,300::numeric),
  ('7d100000-0000-0000-0000-000000000001'::uuid,'ALSAAD',14,null),   -- median 12
  ('7d100000-0000-0000-0000-000000000002'::uuid,null,99,null),
  ('7d100000-0000-0000-0000-000000000003'::uuid,null,22,400),        -- area 0.066, scaled x0.909 = 20.00
  ('7d100000-0000-0000-0000-000000000004'::uuid,null,16,null),       -- area 0.064, scaled x0.9375 = 15.00
  ('7d100000-0000-0000-0000-000000000005'::uuid,null,1,null), ('7d100000-0000-0000-0000-000000000006'::uuid,null,1,null),
  ('7d100000-0000-0000-0000-000000000007'::uuid,null,1,null), ('7d100000-0000-0000-0000-000000000008'::uuid,null,1,null),
  ('7d100000-0000-0000-0000-000000000009'::uuid,null,1,null), ('7d100000-0000-0000-0000-000000000010'::uuid,null,1,null)) v(id,c,r,s);

select is((select array_agg(tender_code order by tender_code) from public.price_book_comparables('identification','wall',false,0.06,_on=>'2026-12-14')),
  array['TT25002','TT25003','TT26001'], 'Only the in-window, same-family, same-supplier, per-unit, unlit lines come back');
select is((select count(*)::int from public.price_book_comparables('identification','wall',false,0.06,_on=>'2026-12-14') where tender_code='TT26001'), 1,
  'One line per tender: two revisions or variants are one piece of evidence');
select is((select line_id from public.price_book_comparables('identification','wall',false,0.06,_on=>'2026-12-14') where tender_code='TT26001'),
  '7d100000-0000-0000-0000-000000000001'::uuid, 'and it is the closest in area');
select is((select median_rate_usd from public.price_book_comparables('identification','wall',false,0.06,_on=>'2026-12-14') where tender_code='TT26001'),
  12.00::numeric, 'A line''s rate is the median over its contractor prices');
select is((select scaled_rate_usd from public.price_book_comparables('identification','wall',false,0.06,_on=>'2026-12-14') where tender_code='TT25003'),
  15.00::numeric, 'A comparable is scaled by target area over its own');
select is((select tender_code from public.price_book_comparables('identification','wall',false,0.06,_on=>'2026-12-14') limit 1),
  'TT26001', 'The closest in area comes first');
select is((select count(*)::int from public.price_book_comparables('other','wall',false,0.06,_on=>'2026-12-14')), 0,
  'An unclassified line never gets comparables');
select is((select count(*)::int from public.price_book_comparables('identification','wall',false,0.06,_on=>'2026-12-14',_exclude_tender=>'TT26001')), 2,
  'A held-out tender is left out of its own evidence');

select results_eq($$ select tenders, cost_low_usd, cost_mid_usd, cost_high_usd, cost_mid_sar
                       from public.price_book_band('identification','wall',false,0.06,_on=>'2026-12-14') $$,
  $$ values (3, 12.00::numeric, 15.00::numeric, 20.00::numeric, 56.25::numeric) $$,
  'The band is min / median / max of the scaled rates, in SAR at the dated 3.75');
select is((select line_ids from public.price_book_band('identification','wall',false,0.06,_on=>'2026-12-14')),
  array['7d100000-0000-0000-0000-000000000001','7d100000-0000-0000-0000-000000000003','7d100000-0000-0000-0000-000000000004']::uuid[],
  'The band cites the rows it was built from');
select is((select selling_tenders from public.price_book_band('identification','wall',false,0.06,_on=>'2026-12-14')), 2,
  'Selling evidence counts only tenders that had a selling rate');
select is((select tenders from public.price_book_band('identification','wall',false,0.06,_on=>'2031-01-01')), 0,
  'Nothing inside the age window means no band, not an old one');
select throws_like($$ select * from public.price_book_band('identification','wall',false,0.06,_on=>'1999-01-01') $$,
  '%No USD->SAR rate%', 'No dated exchange-rate decision, no SAR band');

-- A new RFQ line is classified by the same rules; structured columns win over the text.
insert into public.opportunities (id, project_name, owner_id, created_by, sales_stage)
values ('7d200000-0000-0000-0000-000000000001','pbc-deal','7d000000-0000-0000-0000-000000000001','7d000000-0000-0000-0000-000000000001','rfq_received');
insert into public.boqs (id, related_opportunity_id, title) values ('7d300000-0000-0000-0000-000000000001','7d200000-0000-0000-0000-000000000001','pbc-boq');
insert into public.boq_revisions (id, boq_id, revision_number) values ('7d400000-0000-0000-0000-000000000001','7d300000-0000-0000-0000-000000000001',1);
insert into public.boq_lines (id, revision_id, line_number, sign_type, description, dimensions, illumination, install_type, unit, quantity) values
  ('7d500000-0000-0000-0000-000000000001','7d400000-0000-0000-0000-000000000001',1,'ID-01','Room identification sign','300 x 200 mm','Non-illuminated','wall_screw','No.',10),
  ('7d500000-0000-0000-0000-000000000002','7d400000-0000-0000-0000-000000000001',2,'P-01','Main entrance sign','4500 x 1200 x 300','Yes','pylon','nr',1);
select results_eq($$ select family, mount, illuminated, face_area_m2, uom_class from public.price_book_boq_line_attributes('7d500000-0000-0000-0000-000000000001') $$,
  $$ values ('identification', 'wall', false, 0.06::numeric, 'each') $$, 'A BOQ line gets the archive''s family, mounting, size and UoM class');
select results_eq($$ select family, mount, illuminated from public.price_book_boq_line_attributes('7d500000-0000-0000-0000-000000000002') $$,
  $$ values ('other', 'freestanding', true) $$, 'install_type and a "Yes" illumination column win over silent text');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"7d000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select is((select count(*)::int from public.price_book_comparables('identification','wall',false,0.06,_on=>'2026-12-14')), 0,
  'A supplier gets no comparables: the function reads under the caller''s RLS');

reset role;
select * from finish();
rollback;
