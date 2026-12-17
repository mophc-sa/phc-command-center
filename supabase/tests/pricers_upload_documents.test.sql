-- Estimation and finance add files (they could read them but not upload), including onto a contract.
-- Test user UUIDs use the 7e prefix. Every session carries aal2.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', ('7e000000-0000-0000-0000-00000000000' || n)::uuid,
       'authenticated','authenticated','du-user' || n || '+test@phc-sa.com', now(),
       '{"provider":"email","providers":["email"]}','{}', now(), now()
  from generate_series(1,4) n;
update public.profiles set status = 'active' where id::text like '7e000000-%';
insert into public.user_roles (user_id, role) values
  ('7e000000-0000-0000-0000-000000000001','finance_manager'),
  ('7e000000-0000-0000-0000-000000000002','estimation_manager'),
  ('7e000000-0000-0000-0000-000000000003','viewer'),
  ('7e000000-0000-0000-0000-000000000004','salesperson');
insert into public.opportunities (id, project_name, owner_id, created_by, sales_stage)
values ('7e200001-0000-0000-0000-000000000001','du-deal','7e000000-0000-0000-0000-000000000004','7e000000-0000-0000-0000-000000000004','won');
insert into public.contracts (id, opportunity_id, contract_name, created_by)
values ('7e300001-0000-0000-0000-000000000001','7e200001-0000-0000-0000-000000000001','du-contract','7e000000-0000-0000-0000-000000000004');
-- A rep's file on the deal.
insert into public.documents (id, storage_bucket, storage_path, original_filename, mime_type, size_bytes, checksum, doc_type, uploaded_by) values
  ('7e900001-0000-0000-0000-000000000001','attachments','opportunity/7e2/rep.pdf','rep.pdf','application/pdf',10,repeat('a',64),'drawing','7e000000-0000-0000-0000-000000000004');
insert into public.document_links (document_id, entity_type, entity_id, linked_by)
values ('7e900001-0000-0000-0000-000000000001','opportunity','7e200001-0000-0000-0000-000000000001','7e000000-0000-0000-0000-000000000004');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"7e000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}',true);
create temp table du_doc (id uuid);
grant all on du_doc to authenticated;
select lives_ok($$with ins as (insert into public.documents (storage_bucket, storage_path, original_filename, mime_type, size_bytes, checksum, doc_type, uploaded_by)
  values ('attachments','contract/7e3/invoice.pdf','invoice.pdf','application/pdf',10,repeat('b',64),'contract','7e000000-0000-0000-0000-000000000001') returning id)
  insert into du_doc select id from ins$$,
  'A finance manager registers a file (insert ... returning, as the client does)');
select lives_ok($$insert into public.document_links (document_id, entity_type, entity_id, linked_by)
  select id, 'contract', '7e300001-0000-0000-0000-000000000001', '7e000000-0000-0000-0000-000000000001' from du_doc$$,
  'and attaches it to a contract');
select is((select count(*)::int from public.document_links where entity_type = 'contract' and entity_id = '7e300001-0000-0000-0000-000000000001' and unlinked_at is null), 1,
  'and reads the link back');
select lives_ok($$update public.documents set deleted_at = now(), deleted_by = '7e000000-0000-0000-0000-000000000001' where id = (select id from du_doc)$$,
  'and deletes (soft) a file they added');
select lives_ok($$insert into storage.objects (bucket_id, name, owner) values ('attachments','contract/7e3/invoice.pdf','7e000000-0000-0000-0000-000000000001')$$,
  'and uploads the bytes to the attachments bucket');
update public.documents set deleted_at = now() where id = '7e900001-0000-0000-0000-000000000001';
select is((select deleted_at is null from public.documents where id = '7e900001-0000-0000-0000-000000000001'), true,
  'but cannot delete a file the rep added (the update touches no row)');

select set_config('request.jwt.claims','{"sub":"7e000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select lives_ok($$insert into public.documents (storage_bucket, storage_path, original_filename, mime_type, size_bytes, checksum, doc_type, uploaded_by)
  values ('attachments','opportunity/7e2/est.pdf','est.pdf','application/pdf',10,repeat('c',64),'drawing','7e000000-0000-0000-0000-000000000002')$$,
  'An estimation manager registers a file');

select set_config('request.jwt.claims','{"sub":"7e000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$insert into public.documents (storage_bucket, storage_path, original_filename, mime_type, size_bytes, checksum, doc_type, uploaded_by)
  values ('attachments','opportunity/7e2/v.pdf','v.pdf','application/pdf',10,repeat('d',64),'drawing','7e000000-0000-0000-0000-000000000003')$$,
  '42501', null, 'A viewer still cannot register a file');
select throws_ok($$insert into storage.objects (bucket_id, name, owner) values ('attachments','opportunity/7e2/v.pdf','7e000000-0000-0000-0000-000000000003')$$,
  '42501', null, 'nor upload one');

select * from finish();
rollback;
