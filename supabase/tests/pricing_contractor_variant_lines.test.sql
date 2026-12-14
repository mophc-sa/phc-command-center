-- The same project for another contractor: an identical line shows the price
-- already given in the other contractor's file; an unrelated deal never does.
-- Deals: A primary, B the same project for another contractor (value_counted_on = A),
-- C unrelated with the same line. Users: 1 finance, 2 the deal's salesperson. 8e prefix.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', ('8e000000-0000-0000-0000-00000000000' || n)::uuid,
       'authenticated','authenticated','pcv-user' || n || '+test@phc-sa.com', now(),
       '{"provider":"email","providers":["email"]}','{}', now(), now()
  from generate_series(1,2) n;
update public.profiles set status = 'active' where id::text like '8e000000-%';
insert into public.user_roles (user_id, role) values
  ('8e000000-0000-0000-0000-000000000001','finance_manager'),
  ('8e000000-0000-0000-0000-000000000002','salesperson');
update public.logistics_rates set value = 25 where key = 'default_margin_pct';
insert into public.vendors (id, name) values ('8e100000-0000-0000-0000-000000000001','pcv-vendor');

insert into public.opportunities (id, project_name, owner_id, created_by, sales_stage, extra_data) values
  ('8e20000a-0000-0000-0000-000000000001','Mall (ACC)','8e000000-0000-0000-0000-000000000002','8e000000-0000-0000-0000-000000000002','rfq_received','{}'),
  ('8e20000b-0000-0000-0000-000000000001','Mall (ALSAAD)','8e000000-0000-0000-0000-000000000002','8e000000-0000-0000-0000-000000000002','rfq_received',
   '{"value_counted_on":"8e20000a-0000-0000-0000-000000000001"}'),
  ('8e20000c-0000-0000-0000-000000000001','Other project','8e000000-0000-0000-0000-000000000002','8e000000-0000-0000-0000-000000000002','rfq_received','{}');
insert into public.boqs (id, related_opportunity_id, title)
select ('8e30000' || x || '-0000-0000-0000-000000000001')::uuid, ('8e20000' || x || '-0000-0000-0000-000000000001')::uuid, 'pcv-' || x
  from unnest(array['a','b','c']) x;
insert into public.boq_revisions (id, boq_id, revision_number)
select ('8e40000' || x || '-0000-0000-0000-000000000001')::uuid, ('8e30000' || x || '-0000-0000-0000-000000000001')::uuid, 1
  from unnest(array['a','b','c']) x;
-- A: the room sign (priced 200) and a bare code; B: the same room sign written differently,
-- the same bare code, and a line A does not have; C: the room sign priced 999.
insert into public.boq_lines (id, revision_id, line_number, sign_type, description, dimensions, quantity) values
  ('8e50000a-0000-0000-0000-000000000001','8e40000a-0000-0000-0000-000000000001',1,'ID-01','Room identification sign, acrylic','300 x 200 mm',10),
  ('8e50000a-0000-0000-0000-000000000002','8e40000a-0000-0000-0000-000000000001',2,'X-9',null,null,1),
  ('8e50000b-0000-0000-0000-000000000001','8e40000b-0000-0000-0000-000000000001',4,'id 01','ROOM identification  sign acrylic','300x200mm',6),
  ('8e50000b-0000-0000-0000-000000000002','8e40000b-0000-0000-0000-000000000001',5,'X-9',null,null,1),
  ('8e50000b-0000-0000-0000-000000000003','8e40000b-0000-0000-0000-000000000001',6,'P-01','Pylon','6 m',1),
  ('8e50000c-0000-0000-0000-000000000001','8e40000c-0000-0000-0000-000000000001',1,'ID-01','Room identification sign, acrylic','300 x 200 mm',10);
insert into public.supplier_quotes (id, boq_revision_id, vendor_id, currency, status)
select ('8e60000' || x || '-0000-0000-0000-000000000001')::uuid, ('8e40000' || x || '-0000-0000-0000-000000000001')::uuid,
       '8e100000-0000-0000-0000-000000000001','SAR','responses_received'
  from unnest(array['a','c']) x;
insert into public.supplier_quote_lines (supplier_quote_id, boq_line_id, unit_cost, quantity, line_cost) values
  ('8e60000a-0000-0000-0000-000000000001','8e50000a-0000-0000-0000-000000000001',200,10,2000),
  ('8e60000a-0000-0000-0000-000000000001','8e50000a-0000-0000-0000-000000000002',50,1,50),
  ('8e60000c-0000-0000-0000-000000000001','8e50000c-0000-0000-0000-000000000001',999,10,9990);
insert into public.pricing_files (id, opportunity_id, state, boq_revision_id)
select ('8e70000' || x || '-0000-0000-0000-000000000001')::uuid, ('8e20000' || x || '-0000-0000-0000-000000000001')::uuid,
       'supplier_priced', ('8e40000' || x || '-0000-0000-0000-000000000001')::uuid
  from unnest(array['a','b','c']) x;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"8e000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}',true);

select results_eq($$ select boq_line_id, other_project, other_line_number, supplier_unit_sar
                       from public.pricing_file_variant_lines('8e70000b-0000-0000-0000-000000000001') $$,
  $$ values ('8e50000b-0000-0000-0000-000000000001'::uuid, 'Mall (ACC)'::text, 1, 200.00::numeric) $$,
  'B''s room sign shows A''s supplier price; case, spacing and punctuation do not matter');
select is((select selling_unit_sar from public.pricing_file_variant_lines('8e70000b-0000-0000-0000-000000000001')),
  (select round(selling_price / quantity, 2) from public.pricing_selling_grid where boq_line_id = '8e50000a-0000-0000-0000-000000000001'),
  'and A''s selling unit, as A''s own grid prices it');
select is((select count(*)::int from public.pricing_file_variant_lines('8e70000b-0000-0000-0000-000000000001')
            where boq_line_id = '8e50000b-0000-0000-0000-000000000002'), 0,
  'A sign type with no description or size matches nothing');
select ok(not exists (select 1 from public.pricing_file_variant_lines('8e70000b-0000-0000-0000-000000000001') where supplier_unit_sar = 999),
  'An unrelated deal with the same line never appears');
select results_eq($$ select boq_line_id, other_project, supplier_unit_sar
                       from public.pricing_file_variant_lines('8e70000a-0000-0000-0000-000000000001') $$,
  $$ values ('8e50000a-0000-0000-0000-000000000001'::uuid, 'Mall (ALSAAD)'::text, null::numeric) $$,
  'From the primary, the secondary''s file appears too (not priced yet: no supplier unit)');
select is((select count(*)::int from public.pricing_file_variant_lines('8e70000c-0000-0000-0000-000000000001')), 0,
  'A deal in no quote group has no variants');

select set_config('request.jwt.claims','{"sub":"8e000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select is((select count(*)::int from public.pricing_file_variant_lines('8e70000b-0000-0000-0000-000000000001')), 0,
  'Someone who cannot read cost gets nothing');
reset role;

select * from finish();
rollback;
