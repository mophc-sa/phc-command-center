-- set_contract_tracking: Open / Close and the six notes, independent, audited (Marie, 2026-12-02).
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into public.opportunities (id, project_name) values
  ('2c200000-0000-0000-0000-000000000001', 'contract-tracking-deal');

select lives_ok($$ select public.set_contract_tracking('2c200000-0000-0000-0000-000000000001', 'status', 'close') $$,
  'A status is saved');
select lives_ok($$ select public.set_contract_tracking('2c200000-0000-0000-0000-000000000001', 'note', 'pending_advance_payment') $$,
  'A note is saved, independent of the status');
select is((select contract_status || '/' || contract_note from public.opportunities where id = '2c200000-0000-0000-0000-000000000001'),
  'close/pending_advance_payment', 'Both values are stored');
select throws_ok($$ select public.set_contract_tracking('2c200000-0000-0000-0000-000000000001', 'note', 'shipped') $$,
  '23514', null, 'A note outside the six choices is refused');
select is((select count(*)::int from public.audit_log where entity_id = '2c200000-0000-0000-0000-000000000001'
            and action = 'opportunity.contract_tracking_changed'), 2, 'Each change is audited');

select lives_ok($$ select public.set_contract_tracking('2c200000-0000-0000-0000-000000000001', 'year', '2024') $$,
  'A year awarded is saved');
select throws_ok($$ select public.set_contract_tracking('2c200000-0000-0000-0000-000000000001', 'year', '2019') $$,
  '23514', null, 'A year before 2020 is refused');

select * from finish();
rollback;
