-- Finance plan Phase 0: a contract signed before the system, recorded and approved
-- by finance in one step (Mo, 2026-12-20). Users: 1 finance, 2 deal owner (rep), 3 GM.
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', ('8f000000-0000-0000-0000-00000000000' || n)::uuid,
       'authenticated','authenticated','lg-user' || n || '+test@phc-sa.com', now(),
       '{"provider":"email","providers":["email"]}','{}', now(), now()
  from generate_series(1,3) n;
update public.profiles set status = 'active' where id::text like '8f000000-%';
insert into public.user_roles (user_id, role) values
  ('8f000000-0000-0000-0000-000000000001','finance_manager'),
  ('8f000000-0000-0000-0000-000000000002','salesperson'),
  ('8f000000-0000-0000-0000-000000000003','general_manager');
insert into public.opportunities (id, project_name, project_code, client, owner_id, created_by, sales_stage)
select ('8f20000' || n || '-0000-0000-0000-000000000001')::uuid, 'lg-deal-' || n, 'LG-26-000' || n, 'lg-client',
       '8f000000-0000-0000-0000-000000000002','8f000000-0000-0000-0000-000000000002','contract_received'
  from generate_series(1,2) n;
set local session_replication_role = replica;
insert into public.documents (id, storage_bucket, storage_path, original_filename, mime_type, size_bytes, checksum, doc_type, uploaded_by)
values ('8f400001-0000-0000-0000-000000000001','attachments','lg/contract.pdf','contract.pdf','application/pdf',1024,repeat('a',64),'other','8f000000-0000-0000-0000-000000000001');
set local session_replication_role = origin;

create temp table t (k text primary key, v jsonb);
grant all on t to authenticated;
insert into t values ('terms', '{"reference":"PO-OLD-1","signed_on":"2026-03-01","value":100000,
  "document_id":"8f400001-0000-0000-0000-000000000001",
  "payments":[{"kind":"advance","pct":30},{"kind":"drawings_approval","pct":20},{"kind":"mir","pct":30},{"kind":"wir","pct":20}]}');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"8f000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.contract_legacy_record('8f200001-0000-0000-0000-000000000001', (select v from t where k='terms'))$$,
  '42501', null, 'A rep cannot record a legacy contract');
select throws_ok($$insert into public.contracts (opportunity_id, contract_name, origin) values ('8f200001-0000-0000-0000-000000000001','x','legacy')$$,
  '42501', null, 'A direct insert cannot mark a contract legacy');

select set_config('request.jwt.claims','{"sub":"8f000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.contract_legacy_record('8f200001-0000-0000-0000-000000000001', (select v from t where k='terms') - 'document_id')$$,
  '23514', null, 'The signed contract file is required');
select throws_ok($$select public.contract_legacy_record('8f200001-0000-0000-0000-000000000001', jsonb_set((select v from t where k='terms'),'{payments}','[{"kind":"advance","pct":30},{"kind":"wir","pct":60}]'))$$,
  '23514', null, 'Payments must add up to 100%');
select throws_ok($$select public.contract_legacy_record('8f200001-0000-0000-0000-000000000001', jsonb_set((select v from t where k='terms'),'{value}','0'))$$,
  '23514', null, 'The value is above zero');
select throws_ok($$select public.contract_legacy_record('8f200001-0000-0000-0000-000000000001', (select v from t where k='terms') - 'signed_on')$$,
  '23514', null, 'The signing date is required');

select lives_ok($$select public.contract_legacy_record('8f200001-0000-0000-0000-000000000001', (select v from t where k='terms'))$$,
  'Finance records and approves a legacy contract with no quotation');
select results_eq($$select origin, terms_status, reviewed_by = terms_saved_by, contract_value from public.contracts where opportunity_id = '8f200001-0000-0000-0000-000000000001'$$,
  $$values ('legacy'::text, 'approved'::text, true, 100000::numeric)$$, 'It is legacy, approved, by the same person');
select results_eq($$select count(*)::int, sum(amount)::numeric from public.contract_payments p join public.contracts c on c.id = p.contract_id where c.opportunity_id = '8f200001-0000-0000-0000-000000000001'$$,
  $$values (4, 100000::numeric)$$, 'Four payments that add up to the value');
select throws_ok($$select public.contract_legacy_record('8f200001-0000-0000-0000-000000000001', (select v from t where k='terms'))$$,
  'P0001', null, 'A deal with a contract cannot take a second');
select results_eq($$select count(*)::int from public.contract_profit where opportunity_id = '8f200001-0000-0000-0000-000000000001'$$,
  $$values (1)$$, 'The profit board sees it');
update public.contracts set origin = 'system' where opportunity_id = '8f200001-0000-0000-0000-000000000001';
select results_eq($$select origin from public.contracts where opportunity_id = '8f200001-0000-0000-0000-000000000001'$$,
  $$values ('legacy'::text)$$, 'The origin cannot be changed by hand');

reset role;
select results_eq($$select (after_value->>'self_approved')::boolean from public.audit_log where action = 'contract_terms.legacy_recorded' and entity_id = '8f200001-0000-0000-0000-000000000001'$$,
  $$values (true)$$, 'The audit says it was self-approved');

select * from finish();
rollback;
