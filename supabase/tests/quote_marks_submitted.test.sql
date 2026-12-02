-- A recorded quotation value moves an early deal to Submitted (Marie, 2026-12-02).
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

insert into public.opportunities (id, project_name, sales_stage) values
  ('2d200000-0000-0000-0000-000000000001', 'quote-submitted-a', 'pricing'),
  ('2d200000-0000-0000-0000-000000000002', 'quote-submitted-b', 'rfq_received'),
  ('2d200000-0000-0000-0000-000000000003', 'quote-submitted-c', 'under_negotiation');

insert into public.quotations (quote_number, related_opportunity_id, value, currency, version, status)
values ('QS-TEST-1', '2d200000-0000-0000-0000-000000000001', 152950, 'SAR', 1, 'submitted');
select is((select sales_stage::text from public.opportunities where id = '2d200000-0000-0000-0000-000000000001'),
  'jih', 'A priced quotation row moves a pricing deal to Submitted');

update public.opportunities set quotation_value = 1000 where id = '2d200000-0000-0000-0000-000000000002';
select is((select sales_stage::text from public.opportunities where id = '2d200000-0000-0000-0000-000000000002'),
  'jih', 'A quotation value on the deal moves an RFQ deal to Submitted');

update public.opportunities set quotation_value = 2000 where id = '2d200000-0000-0000-0000-000000000003';
select is((select sales_stage::text from public.opportunities where id = '2d200000-0000-0000-0000-000000000003'),
  'under_negotiation', 'A later stage is never moved back');

select is((select count(*)::int from public.stage_transition_history
            where record_id in ('2d200000-0000-0000-0000-000000000001', '2d200000-0000-0000-0000-000000000002') and to_stage = 'jih'),
  2, 'Each move is in the stage history');

select * from finish();
rollback;
