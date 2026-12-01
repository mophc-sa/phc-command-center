-- The project code typed in "Internal RFQ reference" becomes the intake's code
-- (Mo, 2026-12-01); a repeat gets -2; a partial code keeps the generated one.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000000', '2a000000-0000-0000-0000-000000000001',
   'authenticated', 'authenticated', 'code-ref+test@phc-sa.com', now(),
   '{"provider":"email","providers":["email"]}', '{}', now(), now());
update public.profiles set status = 'active', sales_code = 'ZT' where id = '2a000000-0000-0000-0000-000000000001';

insert into public.inbox_items (id, source_type, project_name, created_by, internal_rfq_reference) values
  ('2a100000-0000-0000-0000-000000000001', 'manual_rfq', 'ref-a', '2a000000-0000-0000-0000-000000000001', ' zz99001 '),
  ('2a100000-0000-0000-0000-000000000002', 'manual_rfq', 'ref-b', '2a000000-0000-0000-0000-000000000001', 'ZZ99001'),
  ('2a100000-0000-0000-0000-000000000003', 'manual_rfq', 'ref-c', '2a000000-0000-0000-0000-000000000001', 'FA'),
  ('2a100000-0000-0000-0000-000000000004', 'manual_rfq', 'ref-d', '2a000000-0000-0000-0000-000000000001', 'ZZ99002-Mockup');

select is((select project_number from public.inbox_items where id = '2a100000-0000-0000-0000-000000000001'), 'ZZ99001',
  'A full code typed in the internal reference becomes the project code');
select is((select project_number from public.inbox_items where id = '2a100000-0000-0000-0000-000000000002'), 'ZZ99001-2',
  '... and the same code again gets -2');
select matches((select project_number from public.inbox_items where id = '2a100000-0000-0000-0000-000000000003'), '^ZT-[0-9]{2}-[0-9]{4}$',
  'A partial code ("FA") keeps the generated one');
select is((select project_number from public.inbox_items where id = '2a100000-0000-0000-0000-000000000004'), 'ZZ99002-MOCKUP',
  'A code with a suffix is kept whole');

select * from finish();
rollback;
