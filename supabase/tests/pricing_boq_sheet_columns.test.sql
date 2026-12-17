-- BOQ sheet columns: comply, drawing ref / missing drawing, finish, and free (user-defined) columns.
-- Test user UUIDs use the 7d prefix. Every session carries aal2.
begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', ('7d000000-0000-0000-0000-00000000000' || n)::uuid,
       'authenticated','authenticated', r || '+test@phc-sa.com', now(),
       '{"provider":"email","providers":["email"]}','{}', now(), now()
  from (values (1,'sc-rep'),(2,'sc-pricer'),(3,'sc-supplier')) v(n, r);
update public.profiles set status = 'active' where id::text like '7d000000-%';
insert into public.user_roles (user_id, role) values
  ('7d000000-0000-0000-0000-000000000001','salesperson'),
  ('7d000000-0000-0000-0000-000000000002','estimation_manager'),
  ('7d000000-0000-0000-0000-000000000002','finance_manager');
insert into public.vendors (id, name) values ('7d100000-0000-0000-0000-000000000001','sc-vendor');
set local session_replication_role = replica;
update public.profiles set vendor_id = '7d100000-0000-0000-0000-000000000001' where id = '7d000000-0000-0000-0000-000000000003';
insert into public.user_roles (user_id, role) values ('7d000000-0000-0000-0000-000000000003','supplier');
set local session_replication_role = origin;

-- Deal 1: a draft revision. Deal 2: a revision frozen with typed and free values on its line. Deal 3: frozen and sent to the supplier.
insert into public.opportunities (id, project_name, owner_id, created_by, sales_stage)
select ('7d20000' || n || '-0000-0000-0000-000000000001')::uuid, 'sc-deal-' || n,
       '7d000000-0000-0000-0000-000000000001','7d000000-0000-0000-0000-000000000001','rfq_received'
  from generate_series(1,3) n;
insert into public.boqs (id, related_opportunity_id, title, extra_columns)
select ('7d40000' || n || '-0000-0000-0000-000000000001')::uuid, ('7d20000' || n || '-0000-0000-0000-000000000001')::uuid, 'sc-boq-' || n,
       case when n > 1 then '[{"key":"cfree001","name":"Supplier ref","type":"text"}]'::jsonb else '[]'::jsonb end
  from generate_series(1,3) n;
insert into public.boq_revisions (id, boq_id, revision_number)
select ('7d50000' || n || '-0000-0000-0000-000000000001')::uuid, ('7d40000' || n || '-0000-0000-0000-000000000001')::uuid, 1
  from generate_series(1,3) n;
insert into public.boq_lines (id, revision_id, line_number, sort_order, sign_type, quantity, comply, comply_note, drawing_ref, drawing_missing, extra) values
  ('7d700001-0000-0000-0000-000000000001','7d500001-0000-0000-0000-000000000001',1,1,'Wall A1',2,null,null,null,false,'{}'),
  ('7d700002-0000-0000-0000-000000000001','7d500002-0000-0000-0000-000000000001',1,1,'Wall B1',1,true,'as per spec 3.2','A-101',false,'{"cfree001":"keep me"}'),
  ('7d700003-0000-0000-0000-000000000001','7d500003-0000-0000-0000-000000000001',1,1,'Wall C1',1,false,'sc-secret-comply-note','sc-secret-drawing',true,'{"cfree001":"sc-secret-free-value"}');
update public.boq_revisions set frozen_at = '2026-11-01 10:00+03', frozen_by = '7d000000-0000-0000-0000-000000000002', status = 'verified'
 where id in ('7d500002-0000-0000-0000-000000000001','7d500003-0000-0000-0000-000000000001');
insert into public.pricing_files (id, opportunity_id, state, boq_revision_id) values
  ('7d600001-0000-0000-0000-000000000001','7d200001-0000-0000-0000-000000000001','package_review','7d500001-0000-0000-0000-000000000001'),
  ('7d600002-0000-0000-0000-000000000001','7d200002-0000-0000-0000-000000000001','package_review','7d500002-0000-0000-0000-000000000001'),
  ('7d600003-0000-0000-0000-000000000001','7d200003-0000-0000-0000-000000000001','boq_frozen','7d500003-0000-0000-0000-000000000001');
insert into public.documents (id, storage_bucket, storage_path, original_filename, mime_type, size_bytes, checksum, doc_type, uploaded_by) values
  ('7d900001-0000-0000-0000-000000000001','attachments','opportunity/7d3/a.pdf','a.pdf','application/pdf',1000,repeat('a',64),'drawing','7d000000-0000-0000-0000-000000000001');
insert into public.document_links (document_id, entity_type, entity_id, linked_by) values
  ('7d900001-0000-0000-0000-000000000001','opportunity','7d200003-0000-0000-0000-000000000001','7d000000-0000-0000-0000-000000000001');
insert into storage.objects (bucket_id, name, owner, version, metadata) values
  ('attachments','opportunity/7d3/a.pdf','7d000000-0000-0000-0000-000000000001','v1','{"size": 1234}');

create temp table sc_inv (id uuid);
grant all on sc_inv to authenticated, service_role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"7d000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.pricing_boq_column_add('7d600001-0000-0000-0000-000000000001','Notes','text')$$, '42501', null, 'A rep cannot add a column');

select set_config('request.jwt.claims','{"sub":"7d000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
-- ---- typed columns
select lives_ok($$select public.pricing_boq_line_update('7d600001-0000-0000-0000-000000000001','7d700001-0000-0000-0000-000000000001',
  '{"comply":"yes","comply_note":"  per spec  ","drawing_ref":"A-7","drawing_missing":true,"finish":"RAL 9010 matt"}')$$, 'A pricer sets comply, drawing and finish');
select is((select comply::text || '|' || comply_note || '|' || drawing_ref || '|' || drawing_missing::text || '|' || finish from public.boq_lines where id = '7d700001-0000-0000-0000-000000000001'),
  'true|per spec|A-7|true|RAL 9010 matt', 'They are stored, trimmed and typed');
select lives_ok($$select public.pricing_boq_line_update('7d600001-0000-0000-0000-000000000001','7d700001-0000-0000-0000-000000000001','{"comply":false}')$$, 'Comply takes JSON false');
select is((select comply from public.boq_lines where id = '7d700001-0000-0000-0000-000000000001'), false, 'and stores no');
select lives_ok($$select public.pricing_boq_line_update('7d600001-0000-0000-0000-000000000001','7d700001-0000-0000-0000-000000000001','{"comply":""}')$$, 'An empty comply clears it');
select is((select comply from public.boq_lines where id = '7d700001-0000-0000-0000-000000000001'), null, 'to not stated');
select throws_ok($$select public.pricing_boq_line_update('7d600001-0000-0000-0000-000000000001','7d700001-0000-0000-0000-000000000001','{"comply":"maybe"}')$$, '23514', null, 'Comply is yes, no or empty');
select throws_ok($$select public.pricing_boq_line_update('7d600001-0000-0000-0000-000000000001','7d700001-0000-0000-0000-000000000001',jsonb_build_object('comply_note', repeat('x', 501)))$$, '23514', null, 'A comply note over 500 characters is refused');
select throws_ok($$select public.pricing_boq_line_update('7d600001-0000-0000-0000-000000000001','7d700001-0000-0000-0000-000000000001','{"unit_price":5}')$$, '23514', null, 'A cost column is still not on the whitelist');

-- ---- free columns
select is((select public.pricing_boq_column_add('7d600001-0000-0000-0000-000000000001','  Client note ','text')->>'name'), 'Client note', 'A pricer adds a text column (name trimmed)');
select is((select public.pricing_boq_column_add('7d600001-0000-0000-0000-000000000001','Weight','number')->>'type'), 'number', 'and a number column');
select throws_ok($$select public.pricing_boq_column_add('7d600001-0000-0000-0000-000000000001','client NOTE','text')$$, '23514', null, 'A second column with the same name (any case) is refused');
select throws_ok($$select public.pricing_boq_column_add('7d600001-0000-0000-0000-000000000001','Date','date')$$, '23514', null, 'Only text and number columns exist');
select is((select jsonb_array_length(extra_columns) from public.boqs where id = '7d400001-0000-0000-0000-000000000001'), 2, 'Both definitions are on the BOQ');

create temp table sc_keys as
  select x->>'name' as name, x->>'key' as key from public.boqs b, jsonb_array_elements(b.extra_columns) x where b.id = '7d400001-0000-0000-0000-000000000001';
grant all on sc_keys to authenticated;

select lives_ok($$select public.pricing_boq_line_update('7d600001-0000-0000-0000-000000000001','7d700001-0000-0000-0000-000000000001',
  jsonb_build_object('extra', jsonb_build_object(
    (select key from sc_keys where name = 'Client note'), 'hello',
    (select key from sc_keys where name = 'Weight'), '12.5')))$$,
  'A pricer writes a text and a number into the free columns');
select is((select count(*)::int from public.boq_lines l, jsonb_object_keys(l.extra) where l.id = '7d700001-0000-0000-0000-000000000001'), 2, 'Both values are stored on the line');
select is((select jsonb_typeof(l.extra->(select key from sc_keys where name = 'Weight')) from public.boq_lines l where l.id = '7d700001-0000-0000-0000-000000000001'),
  'number', 'The number is stored as a JSON number');
select throws_ok($$select public.pricing_boq_line_update('7d600001-0000-0000-0000-000000000001','7d700001-0000-0000-0000-000000000001',
  jsonb_build_object('extra', jsonb_build_object((select key from sc_keys where name = 'Weight'), 'heavy')))$$,
  '23514', null, 'Text in a number column is refused');
select throws_ok($$select public.pricing_boq_line_update('7d600001-0000-0000-0000-000000000001','7d700001-0000-0000-0000-000000000001','{"extra":{"cnope0000":"x"}}')$$,
  '23514', null, 'A key the BOQ does not define is refused');

select lives_ok($$select public.pricing_boq_column_rename('7d600001-0000-0000-0000-000000000001', (select key from sc_keys where name = 'Client note'), 'Remarks')$$, 'A column is renamed');
select is((select count(*)::int from public.boqs b, jsonb_array_elements(b.extra_columns) x where b.id = '7d400001-0000-0000-0000-000000000001' and x->>'name' = 'Remarks'), 1, 'under its new name');
select lives_ok($$select public.pricing_boq_column_delete('7d600001-0000-0000-0000-000000000001', (select key from sc_keys where name = 'Client note'))$$, 'A column is deleted');
select is((select count(*)::int from public.boq_lines l, jsonb_object_keys(l.extra) where l.id = '7d700001-0000-0000-0000-000000000001'), 1, 'and its values leave the lines (the other column keeps its value)');
reset role;  -- the audit log is not readable by a pricer
select is((select count(*)::int from public.audit_log where action in ('pricing_file.boq_column_added','pricing_file.boq_column_renamed','pricing_file.boq_column_deleted') and after_value->>'file_id' = '7d600001-0000-0000-0000-000000000001'), 4, 'Every column change is audited');
set local role authenticated;

-- ---- frozen revision
select throws_ok($$select public.pricing_boq_column_add('7d600002-0000-0000-0000-000000000001','Late','text')$$, 'P0001', null, 'A frozen revision takes no new column');
select throws_ok($$select public.pricing_boq_line_update('7d600002-0000-0000-0000-000000000001','7d700002-0000-0000-0000-000000000001','{"extra":{"cfree001":"changed"}}')$$, '42501', null, 'nor an edit to its free values');

-- Adding to a frozen revision opens a new one that carries the typed columns and the free values forward.
select lives_ok($$select public.pricing_boq_import('7d600002-0000-0000-0000-000000000001','[{"sign_type":"New sign","quantity":1}]'::jsonb, false)$$, 'Adding a line to a frozen revision opens the next one');
select is((select comply::text || '|' || comply_note || '|' || drawing_ref || '|' || (extra->>'cfree001') from public.boq_lines l join public.boq_revisions r on r.id = l.revision_id
            where r.boq_id = '7d400002-0000-0000-0000-000000000001' and r.revision_number = 2 and l.sign_type = 'Wall B1'),
  'true|as per spec 3.2|A-101|keep me', 'The copy keeps comply, the note, the drawing and the free value');

-- ---- supplier isolation
insert into sc_inv select (public.pricing_send_to_supplier('7d600003-0000-0000-0000-000000000001','7d100000-0000-0000-0000-000000000001', current_date + 7,
  array['7d900001-0000-0000-0000-000000000001']::uuid[])->>'invitation_id')::uuid;
select set_config('request.jwt.claims','{"sub":"7d000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}',true);
select is((select count(*)::int from public.boq_lines) + (select count(*)::int from public.boqs), 0, 'A supplier reads no BOQ line and no BOQ directly');
select is(position('sc-secret' in public.supplier_portal_invitation((select id from sc_inv))::text), 0, 'The portal request carries no comply note, drawing reference or free value');
select ok(public.supplier_portal_invitation((select id from sc_inv))::text like '%Wall C1%', 'while it does carry the line itself (the check above is not vacuous)');

select * from finish();
rollback;
