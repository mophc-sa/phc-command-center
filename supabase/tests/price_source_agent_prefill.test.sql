-- Price memory stage 1: a quote's price source is trustworthy.
-- An agent row can never be claimed by a client, and no row can be relabelled
-- into the clean evidence side (design §7.1, the self-confirming underprice).
-- Test user UUIDs use the 7d prefix. Every session carries aal2.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', ('7d000000-0000-0000-0000-00000000000' || n)::uuid,
       'authenticated','authenticated','ps-user' || n || '+test@phc-sa.com', now(),
       '{"provider":"email","providers":["email"]}','{}', now(), now()
  from generate_series(1,2) n;
update public.profiles set status = 'active' where id::text like '7d000000-%';
insert into public.user_roles (user_id, role) values
  ('7d000000-0000-0000-0000-000000000001','salesperson'),
  ('7d000000-0000-0000-0000-000000000002','estimation_manager'),
  ('7d000000-0000-0000-0000-000000000002','finance_manager');
-- Two vendors: supplier_quotes_one_current allows one live quote per
-- (revision, vendor), so the human row and the agent row need different ones.
insert into public.vendors (id, name) values
  ('7d100001-0000-0000-0000-000000000001','ps-vendor-1'),
  ('7d100002-0000-0000-0000-000000000001','ps-vendor-2');
insert into public.opportunities (id, project_name, owner_id, created_by, sales_stage) values
  ('7d200001-0000-0000-0000-000000000001','ps-deal-1',
   '7d000000-0000-0000-0000-000000000001','7d000000-0000-0000-0000-000000000001','rfq_received');
insert into public.boqs (id, related_opportunity_id, title) values
  ('7d400001-0000-0000-0000-000000000001','7d200001-0000-0000-0000-000000000001','ps-boq-1');
-- The revision stays OPEN: the frozen-revision guard is Phase 7B's and already
-- tested. This test is only about `source`, so nothing else must get in the way.
insert into public.boq_revisions (id, boq_id, revision_number) values
  ('7d500001-0000-0000-0000-000000000001','7d400001-0000-0000-0000-000000000001',1);
insert into public.boq_lines (id, revision_id, line_number, sign_type, quantity) values
  ('7d510001-0000-0000-0000-000000000001','7d500001-0000-0000-0000-000000000001',1,'Pylon P1',2);

-- ---- 1. The four values the design needs, and nothing else -----------------
select set_config('request.jwt.claims','{"sub":"7d000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
set local role authenticated;

select lives_ok($$ insert into public.supplier_quotes (id, boq_revision_id, vendor_id, currency, source)
  values ('7d700001-0000-0000-0000-000000000001','7d500001-0000-0000-0000-000000000001','7d100001-0000-0000-0000-000000000001','SAR','internal') $$,
  'internal is accepted: the design''s "human" provenance');

select is((select source from public.supplier_quotes where id = '7d700001-0000-0000-0000-000000000001'), 'internal',
  'The row keeps the source it was inserted with');

select throws_like($$ insert into public.supplier_quotes (id, boq_revision_id, vendor_id, currency, source)
  values ('7d700002-0000-0000-0000-000000000001','7d500001-0000-0000-0000-000000000001','7d100001-0000-0000-0000-000000000001','SAR','archive') $$,
  '%supplier_quotes_source_check%',
  'An unknown provenance is refused by the CHECK, so the evidence filter cannot be bypassed by inventing a value');

-- ---- 2. A client cannot claim the agent's provenance -----------------------
select throws_like($$ insert into public.supplier_quotes (id, boq_revision_id, vendor_id, currency, source)
  values ('7d700003-0000-0000-0000-000000000001','7d500001-0000-0000-0000-000000000001','7d100001-0000-0000-0000-000000000001','SAR','agent_prefill') $$,
  'agent_prefill is set by the pre-fill path%',
  'A pricer cannot write agent_prefill directly');

-- Setting the flag by hand must fail closed: the helper is revoked from
-- authenticated, exactly as _pricing_supplier_entry_open() is.
select set_config('phc.agent_prefill', 'on', true);
select throws_like($$ insert into public.supplier_quotes (id, boq_revision_id, vendor_id, currency, source)
  values ('7d700004-0000-0000-0000-000000000001','7d500001-0000-0000-0000-000000000001','7d100001-0000-0000-0000-000000000001','SAR','agent_prefill') $$,
  'permission denied for function%',
  'A flag set outside the pre-fill RPC fails closed for a client');
select set_config('phc.agent_prefill', '', true);

-- ---- 3. Provenance is immutable: no laundering in either direction ---------
select throws_like($$ update public.supplier_quotes set source = 'portal' where id = '7d700001-0000-0000-0000-000000000001' $$,
  'A quote''s price source cannot change%',
  'A human row cannot be relabelled as a supplier submission');

select lives_ok($$ update public.supplier_quotes set notes = 'ordinary edit' where id = '7d700001-0000-0000-0000-000000000001' $$,
  'An update that leaves source alone still works');

-- The laundering case the guard exists for: an agent row made to look human.
-- Written as the backend writes it (service_role bypasses the client ACL), then
-- attacked as a client.
reset role;
select set_config('phc.agent_prefill', 'on', true);
insert into public.supplier_quotes (id, boq_revision_id, vendor_id, currency, source)
  values ('7d700005-0000-0000-0000-000000000001','7d500001-0000-0000-0000-000000000001','7d100002-0000-0000-0000-000000000001','SAR','agent_prefill');
select set_config('phc.agent_prefill', '', true);
select is((select source from public.supplier_quotes where id = '7d700005-0000-0000-0000-000000000001'), 'agent_prefill',
  'The backend can write agent_prefill behind the flag');

select set_config('request.jwt.claims','{"sub":"7d000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
set local role authenticated;
select throws_like($$ update public.supplier_quotes set source = 'internal' where id = '7d700005-0000-0000-0000-000000000001' $$,
  'A quote''s price source cannot change%',
  'An agent row cannot be laundered into human evidence — the self-confirming underprice is blocked');

select * from finish();
rollback;
