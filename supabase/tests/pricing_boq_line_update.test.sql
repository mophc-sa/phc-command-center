-- The BOQ as a sheet: pricing_boq_line_update. Test user UUIDs use the 7b prefix. Every session carries aal2.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', ('7b000000-0000-0000-0000-00000000000' || n)::uuid,
       'authenticated','authenticated','bu-user' || n || '+test@phc-sa.com', now(),
       '{"provider":"email","providers":["email"]}','{}', now(), now()
  from generate_series(1,2) n;
update public.profiles set status = 'active' where id::text like '7b000000-%';
insert into public.user_roles (user_id, role) values
  ('7b000000-0000-0000-0000-000000000001','salesperson'),
  ('7b000000-0000-0000-0000-000000000002','estimation_manager'),
  ('7b000000-0000-0000-0000-000000000002','finance_manager');

-- Deal 1: draft revision (editable). Deal 2: frozen revision. Deal 3: a line a supplier quote prices.
insert into public.opportunities (id, project_name, owner_id, created_by, sales_stage)
select ('7b20000' || n || '-0000-0000-0000-000000000001')::uuid, 'bu-deal-' || n,
       '7b000000-0000-0000-0000-000000000001','7b000000-0000-0000-0000-000000000001','rfq_received'
  from generate_series(1,3) n;
insert into public.boqs (id, related_opportunity_id, title)
select ('7b40000' || n || '-0000-0000-0000-000000000001')::uuid, ('7b20000' || n || '-0000-0000-0000-000000000001')::uuid, 'bu-boq-' || n
  from generate_series(1,3) n;
insert into public.boq_revisions (id, boq_id, revision_number)
select ('7b50000' || n || '-0000-0000-0000-000000000001')::uuid, ('7b40000' || n || '-0000-0000-0000-000000000001')::uuid, 1
  from generate_series(1,3) n;
insert into public.boq_lines (id, revision_id, line_number, sort_order, sign_type, quantity, width_mm) values
  ('7b700001-0000-0000-0000-000000000001','7b500001-0000-0000-0000-000000000001',1,1,'Wall A1',2,1000),
  ('7b700002-0000-0000-0000-000000000001','7b500002-0000-0000-0000-000000000001',1,1,'Wall B1',1,null),
  ('7b700003-0000-0000-0000-000000000001','7b500003-0000-0000-0000-000000000001',1,1,'Wall C1',1,null);
insert into public.vendors (id, name) values ('7b100000-0000-0000-0000-000000000001','bu-vendor');
insert into public.supplier_quotes (id, boq_revision_id, vendor_id)
values ('7b800003-0000-0000-0000-000000000001','7b500003-0000-0000-0000-000000000001','7b100000-0000-0000-0000-000000000001');
insert into public.supplier_quote_lines (supplier_quote_id, boq_line_id, unit_cost, quantity)
values ('7b800003-0000-0000-0000-000000000001','7b700003-0000-0000-0000-000000000001',100,1);
update public.boq_revisions set frozen_at = '2026-11-01 10:00+03', frozen_by = '7b000000-0000-0000-0000-000000000002', status = 'verified'
 where id = '7b500002-0000-0000-0000-000000000001';
insert into public.pricing_files (id, opportunity_id, state, boq_revision_id) values
  ('7b600001-0000-0000-0000-000000000001','7b200001-0000-0000-0000-000000000001','package_review','7b500001-0000-0000-0000-000000000001'),
  ('7b600002-0000-0000-0000-000000000001','7b200002-0000-0000-0000-000000000001','package_review','7b500002-0000-0000-0000-000000000001'),
  ('7b600003-0000-0000-0000-000000000001','7b200003-0000-0000-0000-000000000001','package_review','7b500003-0000-0000-0000-000000000001');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"7b000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.pricing_boq_line_update('7b600001-0000-0000-0000-000000000001','7b700001-0000-0000-0000-000000000001','{"quantity":5}')$$,
  '42501', null, 'A rep cannot edit a BOQ line');

select set_config('request.jwt.claims','{"sub":"7b000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select lives_ok($$select public.pricing_boq_line_update('7b600001-0000-0000-0000-000000000001','7b700001-0000-0000-0000-000000000001','{"quantity":5,"description":"  Lit face  ","install_type":"pylon"}')$$,
  'A pricer edits several columns at once');
select is((select quantity::text || '|' || description || '|' || install_type::text from public.boq_lines where id = '7b700001-0000-0000-0000-000000000001'),
  '5.000|Lit face|pylon', 'The edit is stored, trimmed and typed');
select is((select width_mm::text from public.boq_lines where id = '7b700001-0000-0000-0000-000000000001'), '1000.0', 'A column that is not in the patch is untouched');
select lives_ok($$select public.pricing_boq_line_update('7b600001-0000-0000-0000-000000000001','7b700001-0000-0000-0000-000000000001','{"width_mm":""}')$$,
  'An empty value clears a nullable column');
select is((select width_mm is null from public.boq_lines where id = '7b700001-0000-0000-0000-000000000001'), true, 'The width is now empty');
select throws_ok($$select public.pricing_boq_line_update('7b600001-0000-0000-0000-000000000001','7b700001-0000-0000-0000-000000000001','{"quantity":0}')$$,
  '23514', null, 'A quantity of zero is refused');
select throws_ok($$select public.pricing_boq_line_update('7b600001-0000-0000-0000-000000000001','7b700001-0000-0000-0000-000000000001','{"sign_type":"  "}')$$,
  '23514', null, 'A blank sign type is refused');
select throws_ok($$select public.pricing_boq_line_update('7b600001-0000-0000-0000-000000000001','7b700001-0000-0000-0000-000000000001','{"install_type":"roof"}')$$,
  '23514', null, 'An unknown install type is refused');
select throws_ok($$select public.pricing_boq_line_update('7b600001-0000-0000-0000-000000000001','7b700001-0000-0000-0000-000000000001','{"unit_price":1}')$$,
  '23514', null, 'A cost column cannot be edited through the sheet');
select throws_ok($$select public.pricing_boq_line_update('7b600001-0000-0000-0000-000000000001','7b700002-0000-0000-0000-000000000001','{"quantity":2}')$$,
  '23514', null, 'A line of another file is refused');
select throws_ok($$select public.pricing_boq_line_update('7b600002-0000-0000-0000-000000000001','7b700002-0000-0000-0000-000000000001','{"quantity":2}')$$,
  '42501', null, 'A frozen revision cannot be edited');
select throws_ok($$select public.pricing_boq_line_update('7b600003-0000-0000-0000-000000000001','7b700003-0000-0000-0000-000000000001','{"quantity":2}')$$,
  'P0001', null, 'A line a supplier quote prices cannot be edited');
reset role;
select is((select count(*)::int from public.audit_log where action = 'pricing_file.boq_line_edited' and (after_value->>'file_id') = '7b600001-0000-0000-0000-000000000001'), 2, 'Each successful edit is audited');

select * from finish();
rollback;
