-- Suggestions from a person's own inbox: only the owner sees and acts on them; nothing is created by itself.
-- Test user UUIDs use the 61… prefix.
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000','61000000-0000-0000-0000-000000000001','authenticated','authenticated','sg-owner+test@phc-sa.com',now(),'{"provider":"email","providers":["email"]}','{}',now(),now()),
  ('00000000-0000-0000-0000-000000000000','61000000-0000-0000-0000-000000000002','authenticated','authenticated','sg-other+test@phc-sa.com',now(),'{"provider":"email","providers":["email"]}','{}',now(),now());
update public.profiles set status = 'active' where id::text like '61000000-%';
insert into public.user_roles (user_id, role) values
  ('61000000-0000-0000-0000-000000000001','salesperson'),
  ('61000000-0000-0000-0000-000000000002','salesperson');
insert into public.mail_connections (user_id, ms_user_id, email, refresh_token_secret_id)
  values ('61000000-0000-0000-0000-000000000001','ms1','sg-owner@example.com', gen_random_uuid());

insert into public.info_mail (id, graph_message_id, subject, received_at, via, mailbox_owner, body_text) values
  ('61100000-0000-0000-0000-000000000001','scan:sg-1','RFQ signage','2026-12-15','scan','61000000-0000-0000-0000-000000000001','thread text'),
  ('61100000-0000-0000-0000-000000000002','scan:sg-2','Lunch','2026-12-15','scan','61000000-0000-0000-0000-000000000001','thread text'),
  ('61100000-0000-0000-0000-000000000003','scan:sg-3','RFQ again','2026-12-15','scan','61000000-0000-0000-0000-000000000001','thread text'),
  ('61100000-0000-0000-0000-000000000004','scan:sg-4','Flaky','2026-12-15','scan','61000000-0000-0000-0000-000000000001','thread text');

select is(public.mail_scan_store('61100000-0000-0000-0000-000000000001','rfq',0.9,'Client asks for signage','{"project_name":"Tower"}'::jsonb), 'suggested',
  'A confident request read is kept as a suggestion');
select is(public.mail_scan_store('61100000-0000-0000-0000-000000000002','general',0.9,'Lunch plans','null'::jsonb), 'ignored',
  'Anything else is ignored');
select is(public.mail_scan_store('61100000-0000-0000-0000-000000000003','rfq',0.4,'Maybe','{"project_name":"X"}'::jsonb), 'ignored',
  'A doubtful read is not suggested');
select is((select status || '/' || coalesce(body_text, '-') from public.info_mail where id = '61100000-0000-0000-0000-000000000002'), 'dismissed/-',
  'An ignored mail keeps no text');
select is(public.mail_scan_store('61100000-0000-0000-0000-000000000004', null, null, null, null), 'retry', 'A failed read is retried...');
select is(public.mail_scan_store('61100000-0000-0000-0000-000000000004', null, null, null, null), 'retry', '...');
select is(public.mail_scan_store('61100000-0000-0000-0000-000000000004', null, null, null, null), 'closed', '...and closed after three');
select is(public.mail_scan_store('61100000-0000-0000-0000-000000000001','rfq',0.9,'again','{}'::jsonb), null, 'A mail is settled once');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"61000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select is((select count(*)::int from public.info_mail where via = 'scan'), 0, 'A colleague sees no one else''s suggestions');
select throws_ok($$ select public.mail_suggestion_dismiss('61100000-0000-0000-0000-000000000001') $$, '42501', null, '... and cannot dismiss them');
select throws_ok($$ select public.mail_scan_store('61100000-0000-0000-0000-000000000001','rfq',0.9,'x','{}'::jsonb) $$, '42501', null, 'Nobody but the service stores a read');

select set_config('request.jwt.claims', '{"sub":"61000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from public.info_mail where via = 'scan' and status = 'new'), 1, 'The owner sees their one suggestion');
select is(public.mail_scan_get(), true, 'Suggestions are on by default');
select lives_ok($$ select public.mail_scan_set(false) $$, 'The owner turns them off');
reset role;
select is((select status from public.info_mail where id = '61100000-0000-0000-0000-000000000001'), 'dismissed',
  'Off clears what was suggested');

select * from finish();
rollback;
