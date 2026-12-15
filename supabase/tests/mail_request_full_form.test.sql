-- An email request fills the whole form on the Outlook-category path; bad list values are dropped.
-- Test user UUIDs use the 60… prefix.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000','60000000-0000-0000-0000-000000000001','authenticated','authenticated','ff-owner+test@phc-sa.com',now(),'{"provider":"email","providers":["email"]}','{}',now(),now());
update public.profiles set status = 'active' where id::text like '60000000-%';
insert into public.user_roles (user_id, role) values ('60000000-0000-0000-0000-000000000001','bd_manager');

insert into public.info_mail (id, graph_message_id, subject, received_at, via, mailbox_owner, attachment_names) values
  ('60100000-0000-0000-0000-000000000001','cat:ff-1','RFQ','2026-12-15','category','60000000-0000-0000-0000-000000000001', array['Site layout.pdf']),
  ('60100000-0000-0000-0000-000000000002','cat:ff-2','RFQ 2','2026-12-15','category','60000000-0000-0000-0000-000000000001', '{}'),
  ('60100000-0000-0000-0000-000000000003','info-ff-3','info RFQ','2026-12-15','info',null,'{}');

create temp table r as select public.mail_category_apply('60100000-0000-0000-0000-000000000001','rfq',0.9,'s',
  '{"project_name":"Tower","contact_title":"Procurement Manager","request_type":"tender_contractor","rfq_from":"main_contractor",
    "client_owner":"Test Developer","main_contractor":"Test Contracting","consultant":"Test Consultants",
    "scope_type":"supply_and_installation","location_city":"other","location":"Al Ula","project_stage":"structure",
    "has_specs":true,"requirements":"Site visit before submission"}'::jsonb, '{}') as item;

select is((select request_type || '/' || rfq_from::text || '/' || scope_type::text || '/' || project_stage::text
  from public.inbox_items where id = (select item from r)),
  'tender_contractor/main_contractor/supply_and_installation/structure', 'The lists are filled from the reading');
select is((select client_owner || '|' || main_contractor || '|' || consultant || '|' || contact_title from public.inbox_items where id = (select item from r)),
  'Test Developer|Test Contracting|Test Consultants|Procurement Manager', 'So are the parties');
select is((select location_city::text || '|' || location_other from public.inbox_items where id = (select item from r)),
  'other|Al Ula', 'A city outside the list is kept as other + its name');
select is((select has_drawings::text || '/' || has_specs::text from public.inbox_items where id = (select item from r)),
  'true/true', 'Drawings from the file name, specs from the reading');
select ok((select notes from public.inbox_items where id = (select item from r)) like '%Site visit before submission%',
  'The requirements are in the notes');

create temp table r2 as select public.mail_category_apply('60100000-0000-0000-0000-000000000002','rfq',0.9,'s',
  '{"request_type":"unknown","rfq_from":"nobody","scope_type":"painting","location_city":"Riyadh","project_stage":"x"}'::jsonb, '{}') as item;
select is((select request_type || '/' || coalesce(rfq_from::text,'-') || '/' || coalesce(scope_type::text,'-') || '/' ||
  coalesce(location_city::text,'-') || '/' || coalesce(project_stage::text,'-') from public.inbox_items where id = (select item from r2)),
  'jih/-/-/-/-', 'Values outside the lists are dropped; the type falls back to JIH');

create temp table r3 as select public.info_mail_create_intake('60100000-0000-0000-0000-000000000003',
  '{"rfq_from":"main_contractor","main_contractor":"X"}'::jsonb) as item;
select is((select coalesce(rfq_from::text,'-') || '/' || coalesce(main_contractor,'-') from public.inbox_items where id = (select item from r3)),
  '-/-', 'info@ requests are unchanged');

select * from finish();
rollback;
