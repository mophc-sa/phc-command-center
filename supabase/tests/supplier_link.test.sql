-- Supplier link (slice 1): token + emailed code, a session scoped to one request, no account.
-- Test user UUIDs use the a7 prefix.
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', ('a7000000-0000-0000-0000-00000000000' || n)::uuid, 'authenticated','authenticated',
       r || '+test@phc-sa.com', now(), '{"provider":"email","providers":["email"]}','{}', now(), now()
  from (values (1,'sl-rep'),(2,'sl-pricer')) v(n, r);
update public.profiles set status = 'active' where id::text like 'a7000000-%';
insert into public.user_roles (user_id, role) values
  ('a7000000-0000-0000-0000-000000000001','salesperson'),
  ('a7000000-0000-0000-0000-000000000002','estimation_manager');
insert into public.vendors (id, name) values ('a7100001-0000-0000-0000-000000000001','sl-vendor');
insert into public.opportunities (id, project_name, owner_id, created_by, sales_stage) values
  ('a7200001-0000-0000-0000-000000000001','sl-deal','a7000000-0000-0000-0000-000000000001','a7000000-0000-0000-0000-000000000001','rfq_received');
insert into public.boqs (id, related_opportunity_id, title) values ('a7400001-0000-0000-0000-000000000001','a7200001-0000-0000-0000-000000000001','sl-boq');
insert into public.boq_revisions (id, boq_id, revision_number) values ('a7500001-0000-0000-0000-000000000001','a7400001-0000-0000-0000-000000000001',1);
insert into public.boq_lines (id, revision_id, line_number, sign_type, quantity, has_screen) values
  ('a7510001-0000-0000-0000-000000000001','a7500001-0000-0000-0000-000000000001',1,'Pylon P1',2,false);
update public.boq_revisions set frozen_at = now(), frozen_by = 'a7000000-0000-0000-0000-000000000002', status = 'verified'
 where id = 'a7500001-0000-0000-0000-000000000001';
insert into public.pricing_files (id, opportunity_id, state, boq_revision_id) values
  ('a7600001-0000-0000-0000-000000000001','a7200001-0000-0000-0000-000000000001','boq_frozen','a7500001-0000-0000-0000-000000000001');
insert into public.documents (id, storage_bucket, storage_path, original_filename, mime_type, size_bytes, checksum, doc_type, uploaded_by) values
  ('a7700001-0000-0000-0000-000000000001','attachments','opportunity/a71/a.pdf','a.pdf','application/pdf',1000,repeat('a',64),'drawing','a7000000-0000-0000-0000-000000000001');
insert into public.document_links (document_id, entity_type, entity_id, linked_by) values
  ('a7700001-0000-0000-0000-000000000001','opportunity','a7200001-0000-0000-0000-000000000001','a7000000-0000-0000-0000-000000000001');
insert into storage.objects (bucket_id, name, owner, version, metadata) values
  ('attachments','opportunity/a71/a.pdf','a7000000-0000-0000-0000-000000000001','v1','{"size": 1000}');

create temp table sl_ref (k text, v text);
grant all on sl_ref to authenticated, service_role;

-- Privileges: the supplier-facing functions are service_role only.
select ok(not has_function_privilege('authenticated','public.supplier_link_verify(text,text)','EXECUTE')
      and not has_function_privilege('anon','public.supplier_link_verify(text,text)','EXECUTE')
      and not has_function_privilege('authenticated','public.supplier_link_read(text)','EXECUTE')
      and not has_function_privilege('authenticated','public.supplier_link_submit(text,jsonb,jsonb,text)','EXECUTE')
      and has_function_privilege('service_role','public.supplier_link_submit(text,jsonb,jsonb,text)','EXECUTE'),
  'verify, read and submit are for the Edge Function (service_role) only');
select ok(not has_function_privilege('anon','public.supplier_link_issue(uuid)','EXECUTE'), 'anon cannot issue a link');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a7000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
insert into sl_ref select 'inv', public.pricing_send_to_supplier('a7600001-0000-0000-0000-000000000001','a7100001-0000-0000-0000-000000000001',
  current_date + 7, array['a7700001-0000-0000-0000-000000000001']::uuid[])->>'invitation_id';

select set_config('request.jwt.claims','{"sub":"a7000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}',true);
select throws_ok(format($$select public.supplier_link_issue('%s')$$, (select v from sl_ref where k='inv')), '42501', null, 'A salesperson cannot issue a link');
select throws_ok(format($$select public.supplier_link_revoke('%s')$$, (select v from sl_ref where k='inv')), '42501', null, 'Nor revoke one');

select set_config('request.jwt.claims','{"sub":"a7000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
insert into sl_ref select 'issue1', public.supplier_link_issue((select v::uuid from sl_ref where k='inv'))::text;
select ok((select v::jsonb->>'code' ~ '^[0-9]{6}$' and length(v::jsonb->>'token') = 64 from sl_ref where k='issue1'),
  'A pricer gets a 64-character token and a 6-digit code');
reset role;
select ok(not exists (select 1 from public.supplier_links where token_hash = (select v::jsonb->>'token' from sl_ref where k='issue1')
                          or code_hash = (select v::jsonb->>'code' from sl_ref where k='issue1')),
  'Only hashes are stored');
select is((select expires_at from public.supplier_links where revoked_at is null),
  ((current_date + 10)::timestamp at time zone 'Asia/Riyadh'), 'The link lasts until two days after the reply-by date (Riyadh)');

set local role service_role;
select is(public.supplier_link_verify((select v::jsonb->>'token' from sl_ref where k='issue1'), '000000')->>'reason', 'invalid'
  , 'A wrong code is refused');
select is(public.supplier_link_verify('nope', '000000')->>'reason', 'invalid', 'An unknown token gets the same answer');
reset role;
select is((select failed_attempts from public.supplier_links where revoked_at is null), 1, 'The wrong code was counted');
set local role service_role;
insert into sl_ref select 'ver1', public.supplier_link_verify((select v::jsonb->>'token' from sl_ref where k='issue1'),
  (select v::jsonb->>'code' from sl_ref where k='issue1'))::text;
select is((select v::jsonb->>'ok' from sl_ref where k='ver1'), 'true', 'The right code opens a session');
reset role;
select is((select failed_attempts from public.supplier_links where revoked_at is null), 0, 'And clears the counter');
set local role service_role;
insert into sl_ref select 'read1', public.supplier_link_read((select v::jsonb->>'session' from sl_ref where k='ver1'))::text;
select is((select jsonb_array_length(v::jsonb->'lines') || '/' || (v::jsonb->>'status') from sl_ref where k='read1'), '1/open',
  'The session reads its own request: one open line');
select throws_ok($$select public.supplier_link_read('not-a-session')$$, '42501', null, 'A made-up session reads nothing');

-- Re-issue revokes the old link and its sessions stop working.
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a7000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
insert into sl_ref select 'issue2', public.supplier_link_issue((select v::uuid from sl_ref where k='inv'))::text;
reset role;
set local role service_role;
select throws_ok(format($$select public.supplier_link_read('%s')$$, (select v::jsonb->>'session' from sl_ref where k='ver1')), '42501', null,
  'Issuing a new link ends the old link''s session');
-- Five wrong codes lock it; then even the right code is refused.
select is((select string_agg(public.supplier_link_verify((select v::jsonb->>'token' from sl_ref where k='issue2'), '00000' || n)->>'reason', ',' order by n)
             from generate_series(1,5) n), 'invalid,invalid,invalid,invalid,locked', 'Five wrong codes lock the link');
select is(public.supplier_link_verify((select v::jsonb->>'token' from sl_ref where k='issue2'), (select v::jsonb->>'code' from sl_ref where k='issue2'))->>'reason',
  'locked', 'A locked link refuses the right code');

-- A pricer issues a fresh one; the supplier submits through it.
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a7000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
insert into sl_ref select 'issue3', public.supplier_link_issue((select v::uuid from sl_ref where k='inv'))::text;
reset role;
select set_config('request.jwt.claims','',true); -- the Edge Function carries no user
set local role service_role;
insert into sl_ref select 'ver3', public.supplier_link_verify((select v::jsonb->>'token' from sl_ref where k='issue3'),
  (select v::jsonb->>'code' from sl_ref where k='issue3'))::text;
-- Five wrong codes lock the link for new verifications, but the open session keeps working.
select is((select string_agg(public.supplier_link_verify((select v::jsonb->>'token' from sl_ref where k='issue3'), '00000' || n)->>'reason', ',' order by n)
             from generate_series(1,5) n), 'invalid,invalid,invalid,invalid,locked', 'Someone with only the token can lock the link');
insert into sl_ref select 'line', (public.supplier_link_read((select v::jsonb->>'session' from sl_ref where k='ver3'))->'lines'->0->>'line_id');
select is((select jsonb_array_length(public.supplier_link_read((select v::jsonb->>'session' from sl_ref where k='ver3'))->'lines')), 1, 'but the supplier''s open session still works');
select throws_ok(format($$select public.supplier_link_submit('bad', '[{"line_id":"%s","unit_cost":"10"}]'::jsonb,
  '{"lead_time_days":30,"payment_terms":"x","valid_until":"2099-12-31"}'::jsonb, 'en')$$, (select v from sl_ref where k='line')), '42501', null,
  'A bad session cannot submit');
select is(public.supplier_link_submit((select v::jsonb->>'session' from sl_ref where k='ver3'),
  jsonb_build_array(jsonb_build_object('line_id', (select v from sl_ref where k='line'), 'unit_cost', '700.5')),
  '{"lead_time_days":30,"payment_terms":"30% advance","valid_until":"2099-12-31"}'::jsonb, 'en')->>'lines', '1', 'The supplier submits through the link');
reset role;
select is((select f.state::text from public.pricing_files f where f.id = 'a7600001-0000-0000-0000-000000000001'), 'supplier_priced',
  'The file moves to supplier priced, as with the portal');
select ok(exists (select 1 from public.supplier_quotes where boq_revision_id = 'a7500001-0000-0000-0000-000000000001' and source = 'portal' and created_by is null),
  'The quote is the supplier''s own, recorded without any user');
select ok(exists (select 1 from public.audit_log where action = 'supplier_link.submitted'), 'The submission is audited');
select ok(exists (select 1 from public.notifications where notification_type = 'pricing_supplier_submitted'), 'The accountant is notified');

select * from finish();
rollback;
