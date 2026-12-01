-- merge_company moves every link from the duplicate account to the original and
-- archives the duplicate (Mo / Marie, 2026-12-01).
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into public.companies (id, name) values
  ('2b000000-0000-0000-0000-000000000001', 'Merge Keep Co'),
  ('2b000000-0000-0000-0000-000000000002', 'Merge Keep Co');
insert into public.contacts (id, name, company_id) values
  ('2b100000-0000-0000-0000-000000000001', 'Dup contact', '2b000000-0000-0000-0000-000000000002');
insert into public.opportunities (id, project_name, company_id, main_contractor_id) values
  ('2b200000-0000-0000-0000-000000000001', 'merge-deal', '2b000000-0000-0000-0000-000000000002', '2b000000-0000-0000-0000-000000000002');

select lives_ok($$ select public.merge_company('2b000000-0000-0000-0000-000000000002', '2b000000-0000-0000-0000-000000000001') $$,
  'The duplicate merges into the original');
select is((select company_id from public.contacts where id = '2b100000-0000-0000-0000-000000000001'),
  '2b000000-0000-0000-0000-000000000001'::uuid, 'Its contacts move to the original');
select is((select company_id::text || '/' || main_contractor_id::text from public.opportunities where id = '2b200000-0000-0000-0000-000000000001'),
  '2b000000-0000-0000-0000-000000000001/2b000000-0000-0000-0000-000000000001', 'Its deals move, as client and as contractor');
select isnt((select archived_at from public.companies where id = '2b000000-0000-0000-0000-000000000002'), null,
  'The duplicate is archived, not deleted');
select throws_ok($$ select public.merge_company('2b000000-0000-0000-0000-000000000001', '2b000000-0000-0000-0000-000000000001') $$,
  '23514', null, 'An account cannot merge into itself');

select * from finish();
rollback;
