-- Pricing file: due date from the RFQ, and a bell for estimation on arrival.
-- Test user UUIDs use the 5d… prefix.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000','5d000000-0000-0000-0000-000000000001','authenticated','authenticated','pd-rep+test@phc-sa.com',now(),'{"provider":"email","providers":["email"]}','{}',now(),now()),
  ('00000000-0000-0000-0000-000000000000','5d000000-0000-0000-0000-000000000002','authenticated','authenticated','pd-pricer+test@phc-sa.com',now(),'{"provider":"email","providers":["email"]}','{}',now(),now());
update public.profiles set status = 'active' where id::text like '5d000000-%';
insert into public.user_roles (user_id, role) values
  ('5d000000-0000-0000-0000-000000000001','salesperson'),
  ('5d000000-0000-0000-0000-000000000002','estimation_manager');
insert into public.opportunities (id, project_name, owner_id, created_by, sales_stage) values
  ('5d200000-0000-0000-0000-000000000001','pd-deal','5d000000-0000-0000-0000-000000000001','5d000000-0000-0000-0000-000000000001','rfq_received'),
  ('5d200000-0000-0000-0000-000000000002','pd-deal-2','5d000000-0000-0000-0000-000000000001','5d000000-0000-0000-0000-000000000001','rfq_received');

insert into public.rfqs (id, opportunity_id, sales_owner_id, status, response_due_date)
values ('5d300000-0000-0000-0000-000000000001','5d200000-0000-0000-0000-000000000001','5d000000-0000-0000-0000-000000000001','open','2026-12-30');

select is((select due_at from public.pricing_files where opportunity_id = '5d200000-0000-0000-0000-000000000001'),
  '2026-12-30'::date, 'A file opened by an RFQ carries the RFQ deadline');

select is((select count(*)::int from public.notifications
  where recipient_user_id = '5d000000-0000-0000-0000-000000000002' and notification_type = 'pricing_received'
    and entity_id = '5d200000-0000-0000-0000-000000000001'), 1,
  'Estimation gets one bell when the file is received');
select ok((select body from public.notifications
  where recipient_user_id = '5d000000-0000-0000-0000-000000000002' and notification_type = 'pricing_received'
    and entity_id = '5d200000-0000-0000-0000-000000000001') like '%2026-12-30%',
  '... and the bell names the due date');
select is((select count(*)::int from public.notifications
  where recipient_user_id = '5d000000-0000-0000-0000-000000000001' and notification_type = 'pricing_received'), 0,
  'The sales rep is not notified');

update public.rfqs set response_due_date = '2027-01-05' where id = '5d300000-0000-0000-0000-000000000001';
select is((select due_at from public.pricing_files where opportunity_id = '5d200000-0000-0000-0000-000000000001'),
  '2027-01-05'::date, 'Moving the RFQ deadline moves the file date');

-- A date set on the file itself is not overwritten by a later RFQ change.
update public.pricing_files set due_at = '2027-02-01' where opportunity_id = '5d200000-0000-0000-0000-000000000001';
update public.rfqs set response_due_date = '2027-01-10' where id = '5d300000-0000-0000-0000-000000000001';
select is((select due_at from public.pricing_files where opportunity_id = '5d200000-0000-0000-0000-000000000001'),
  '2027-02-01'::date, 'A date set on the file by hand stays');

-- An RFQ with no deadline still opens a file, with no date.
insert into public.rfqs (id, opportunity_id, sales_owner_id, status)
values ('5d300000-0000-0000-0000-000000000002','5d200000-0000-0000-0000-000000000002','5d000000-0000-0000-0000-000000000001','open');
select is((select due_at from public.pricing_files where opportunity_id = '5d200000-0000-0000-0000-000000000002'),
  null::date, 'No RFQ deadline, no file date');

select * from finish();
rollback;
