-- New Intake reads one email: who sees a person's own mail, and who may attach it.
-- Test user UUIDs use the 5e… prefix.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000','5e000000-0000-0000-0000-000000000001','authenticated','authenticated','mr-owner+test@phc-sa.com',now(),'{"provider":"email","providers":["email"]}','{}',now(),now()),
  ('00000000-0000-0000-0000-000000000000','5e000000-0000-0000-0000-000000000002','authenticated','authenticated','mr-router+test@phc-sa.com',now(),'{"provider":"email","providers":["email"]}','{}',now(),now());
update public.profiles set status = 'active' where id::text like '5e000000-%';
insert into public.user_roles (user_id, role) values
  ('5e000000-0000-0000-0000-000000000001','bd_manager'),
  ('5e000000-0000-0000-0000-000000000002','sales_manager');

insert into public.info_mail (id, graph_message_id, subject, received_at, via, mailbox_owner) values
  ('5e100000-0000-0000-0000-000000000001','link:mr-1','RFQ signage','2026-12-15','link','5e000000-0000-0000-0000-000000000001'),
  ('5e100000-0000-0000-0000-000000000002','info-mr-2','info@ RFQ','2026-12-15','info',null);
insert into public.inbox_items (id, source_type, project_name, created_by) values
  ('5e200000-0000-0000-0000-000000000001','info_mailbox','mr-project','5e000000-0000-0000-0000-000000000001'),
  ('5e200000-0000-0000-0000-000000000002','info_mailbox','mr-project-2','5e000000-0000-0000-0000-000000000002');

select throws_ok($$ insert into public.info_mail (graph_message_id, received_at, via) values ('link:bad', now(), 'link') $$,
  '23514', null, 'A link row must name its mailbox owner');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"5e000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}', true);
select is((select count(*)::int from public.info_mail where id::text like '5e100000-%'), 1,
  'A router reads info@ mail, not a colleague''s own email');
select throws_ok($$ select public.mail_request_attach('5e100000-0000-0000-0000-000000000001','5e200000-0000-0000-0000-000000000002') $$,
  '42501', null, 'Nobody attaches someone else''s email');

select set_config('request.jwt.claims', '{"sub":"5e000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from public.info_mail where id = '5e100000-0000-0000-0000-000000000001'), 1,
  'The owner reads their own email');
select throws_ok($$ select public.mail_request_attach('5e100000-0000-0000-0000-000000000001','5e200000-0000-0000-0000-000000000002') $$,
  '42501', null, '... and attaches it only to a request they created');
select lives_ok($$ select public.mail_request_attach('5e100000-0000-0000-0000-000000000001','5e200000-0000-0000-0000-000000000001') $$,
  'The owner attaches it to their new request');
select throws_ok($$ select public.mail_request_attach('5e100000-0000-0000-0000-000000000001','5e200000-0000-0000-0000-000000000001') $$,
  '42501', null, '... once');
reset role;

select is((select status from public.info_mail where id = '5e100000-0000-0000-0000-000000000001'), 'intake_created',
  'The email is now the request''s source');

select * from finish();
rollback;
