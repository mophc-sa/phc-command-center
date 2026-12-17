-- Estimation and finance can log an activity on a deal they can read; nobody else is widened.
-- Test user UUIDs use the 7c prefix. Every session carries aal2.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', ('7c000000-0000-0000-0000-00000000000' || n)::uuid,
       'authenticated','authenticated','la-user' || n || '+test@phc-sa.com', now(),
       '{"provider":"email","providers":["email"]}','{}', now(), now()
  from generate_series(1,5) n;
update public.profiles set status = 'active' where id::text like '7c000000-%';
insert into public.user_roles (user_id, role) values
  ('7c000000-0000-0000-0000-000000000001','salesperson'),
  ('7c000000-0000-0000-0000-000000000002','finance_manager'),
  ('7c000000-0000-0000-0000-000000000003','viewer'),
  ('7c000000-0000-0000-0000-000000000004','estimation_manager');
-- User 5 has no role at all.
insert into public.opportunities (id, project_name, owner_id, created_by, sales_stage)
values ('7c200001-0000-0000-0000-000000000001', 'la-deal', '7c000000-0000-0000-0000-000000000001', '7c000000-0000-0000-0000-000000000001', 'rfq_received');

set local role authenticated;

select set_config('request.jwt.claims','{"sub":"7c000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select lives_ok($$insert into public.activities (activity_type, status, summary, related_opportunity_id, owner_id, created_by)
  values ('call','logged','finance call','7c200001-0000-0000-0000-000000000001','7c000000-0000-0000-0000-000000000002','7c000000-0000-0000-0000-000000000002')$$,
  'A finance manager logs an activity on a deal');
select is((select count(*)::int from public.activities where summary = 'finance call'), 1, 'and reads it back (insert ... returning works)');
select throws_ok($$insert into public.activities (activity_type, status, summary, owner_id, created_by)
  values ('note','logged','hangs off nothing','7c000000-0000-0000-0000-000000000002','7c000000-0000-0000-0000-000000000002')$$,
  '42501', null, 'A pricer cannot log an activity that points at no record they can read');

select set_config('request.jwt.claims','{"sub":"7c000000-0000-0000-0000-000000000004","role":"authenticated","aal":"aal2"}',true);
select lives_ok($$insert into public.activities (activity_type, status, summary, related_opportunity_id, owner_id, created_by)
  values ('note','logged','estimation note','7c200001-0000-0000-0000-000000000001','7c000000-0000-0000-0000-000000000004','7c000000-0000-0000-0000-000000000004')$$,
  'An estimation manager logs an activity on a deal');

select set_config('request.jwt.claims','{"sub":"7c000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$insert into public.activities (activity_type, status, summary, related_opportunity_id, owner_id, created_by)
  values ('note','logged','viewer note','7c200001-0000-0000-0000-000000000001','7c000000-0000-0000-0000-000000000003','7c000000-0000-0000-0000-000000000003')$$,
  '42501', null, 'A viewer still cannot log an activity');

select set_config('request.jwt.claims','{"sub":"7c000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$insert into public.activities (activity_type, status, summary, related_opportunity_id, owner_id, created_by)
  values ('note','logged','no-role note','7c200001-0000-0000-0000-000000000001','7c000000-0000-0000-0000-000000000005','7c000000-0000-0000-0000-000000000005')$$,
  '42501', null, 'A user with no role (a supplier account has none of these roles) still cannot');

select set_config('request.jwt.claims','{"sub":"7c000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}',true);
select lives_ok($$insert into public.activities (activity_type, status, summary, related_opportunity_id, owner_id, created_by)
  values ('call','logged','rep call','7c200001-0000-0000-0000-000000000001','7c000000-0000-0000-0000-000000000001','7c000000-0000-0000-0000-000000000001')$$,
  'The salesperson still logs an activity');

select * from finish();
rollback;
