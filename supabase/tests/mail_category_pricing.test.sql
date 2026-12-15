-- Outlook category "PHC Pricing": the request is the tagger's, in the review queue, once, with their files.
-- Test user UUIDs use the 5f… prefix.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000','5f000000-0000-0000-0000-000000000001','authenticated','authenticated','mc-owner+test@phc-sa.com',now(),'{"provider":"email","providers":["email"]}','{}',now(),now()),
  ('00000000-0000-0000-0000-000000000000','5f000000-0000-0000-0000-000000000002','authenticated','authenticated','mc-other+test@phc-sa.com',now(),'{"provider":"email","providers":["email"]}','{}',now(),now());
update public.profiles set status = 'active' where id::text like '5f000000-%';
insert into public.user_roles (user_id, role) values
  ('5f000000-0000-0000-0000-000000000001','bd_manager'),
  ('5f000000-0000-0000-0000-000000000002','bd_manager');

select throws_ok($$ insert into public.info_mail (graph_message_id, received_at, via) values ('cat:bad', now(), 'category') $$,
  '23514', null, 'A category row must name its mailbox owner');

insert into public.info_mail (id, graph_message_id, subject, from_email, received_at, via, mailbox_owner, attachment_names) values
  ('5f100000-0000-0000-0000-000000000001','cat:mc-1','RFQ signage tower','client@example.com','2026-12-15','category',
   '5f000000-0000-0000-0000-000000000001', array['Tower BOQ.xlsx','drawings.pdf']),
  ('5f100000-0000-0000-0000-000000000002','info-mc-2','info@ RFQ','client2@example.com','2026-12-15','info',null,'{}');
insert into public.documents (id, storage_path, original_filename, uploaded_by) values
  ('5f300000-0000-0000-0000-000000000001','inbox_item/mail-5f100000-0000-0000-0000-000000000001/a-Tower_BOQ.xlsx','Tower BOQ.xlsx','5f000000-0000-0000-0000-000000000001'),
  ('5f300000-0000-0000-0000-000000000002','inbox_item/mail-x/other.pdf','other.pdf','5f000000-0000-0000-0000-000000000002');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"5f000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from public.info_mail where id = '5f100000-0000-0000-0000-000000000001'), 1,
  'The tagger reads their own tagged email');
select throws_ok($$ select public.mail_category_apply('5f100000-0000-0000-0000-000000000001','rfq',0.9,'s','{}'::jsonb,'{}') $$,
  '42501', null, 'Only the service creates the request');
select set_config('request.jwt.claims', '{"sub":"5f000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select is((select count(*)::int from public.info_mail where id = '5f100000-0000-0000-0000-000000000001'), 0,
  'A colleague does not read it');
reset role;

create temp table r as select public.mail_category_apply(
  '5f100000-0000-0000-0000-000000000001', 'rfq', 0.9, 'Signage for the tower',
  '{"project_name":"Tower signage","company":"Acme Contracting","deadline":"2026-12-30"}'::jsonb,
  array['5f300000-0000-0000-0000-000000000001','5f300000-0000-0000-0000-000000000002']::uuid[]) as item;

select isnt((select item from r), null, 'A request is created');
select is((select created_by from public.inbox_items where id = (select item from r)),
  '5f000000-0000-0000-0000-000000000001'::uuid, '... as the tagger''s');
select is((select assigned_owner_id from public.inbox_items where id = (select item from r)),
  '5f000000-0000-0000-0000-000000000001'::uuid, '... owned by them');
select is((select review_state || '/' || request_type || '/' || source_type::text from public.inbox_items where id = (select item from r)),
  'pending_review/jih/email_placeholder', '... in the review queue as a JIH request from email');
select is((select project_name || '|' || deadline::text from public.inbox_items where id = (select item from r)),
  'Tower signage|2026-12-30', '... filled from the AI reading');
select is((select has_boq from public.inbox_items where id = (select item from r)), true, '... with the BOQ ticked from the file name');
select is((select array_agg(document_id::text) from public.document_links where entity_type = 'inbox_item' and entity_id = (select item from r)),
  array['5f300000-0000-0000-0000-000000000001'], 'Only the tagger''s own files are linked');
select is(public.mail_category_apply('5f100000-0000-0000-0000-000000000001','rfq',0.9,'s','{}'::jsonb,'{}'), null,
  'A second run creates nothing');
select is((select count(*)::int from public.inbox_items where id in (select inbox_item_id from public.info_mail where id = '5f100000-0000-0000-0000-000000000001')), 1,
  '... one request per email');

create temp table r2 as select public.info_mail_create_intake('5f100000-0000-0000-0000-000000000002', '{}'::jsonb) as item;
select is((select source_type::text || '/' || request_type from public.inbox_items where id = (select item from r2)),
  'info_mailbox/unknown', 'info@ mail still becomes an info_mailbox request of unknown type');

select * from finish();
rollback;
