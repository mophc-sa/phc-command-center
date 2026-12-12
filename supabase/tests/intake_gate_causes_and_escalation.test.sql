-- Price memory stage 1 part 2: the intake gate's four completions.
-- Causes are countable, the pack has a third state, pricing past a missing BOQ
-- has to state its assumption, and an unanswered request escalates.
-- Test user UUIDs use the 7e prefix. Every session carries aal2.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', ('7e000000-0000-0000-0000-00000000000' || n)::uuid,
       'authenticated','authenticated','ig-user' || n || '+test@phc-sa.com', now(),
       '{"provider":"email","providers":["email"]}','{}', now(), now()
  from generate_series(1,2) n;
update public.profiles set status = 'active' where id::text like '7e000000-%';
insert into public.user_roles (user_id, role) values
  ('7e000000-0000-0000-0000-000000000001','sales_manager'),  -- may decide a review
  ('7e000000-0000-0000-0000-000000000002','salesperson');     -- may not

insert into public.inbox_items (id, source_type, project_name, created_by) values
  ('7e100000-0000-0000-0000-000000000001','manual_rfq','ig-a','7e000000-0000-0000-0000-000000000001'),
  ('7e100000-0000-0000-0000-000000000002','manual_rfq','ig-b','7e000000-0000-0000-0000-000000000001'),
  ('7e100000-0000-0000-0000-000000000003','manual_rfq','ig-c','7e000000-0000-0000-0000-000000000001'),
  ('7e100000-0000-0000-0000-000000000004','manual_rfq','ig-d','7e000000-0000-0000-0000-000000000001'),
  ('7e100000-0000-0000-0000-000000000005','manual_rfq','ig-e','7e000000-0000-0000-0000-000000000001'),
  ('7e100000-0000-0000-0000-000000000006','manual_rfq','ig-f','7e000000-0000-0000-0000-000000000001');

-- ---- The third state ------------------------------------------------------
select is((select has_boq from public.inbox_items where id = '7e100000-0000-0000-0000-000000000001'), null,
  'A newly ingested request says "not verified", not "the client sent no BOQ"');

select lives_ok($$ update public.inbox_items set has_boq = false where id = '7e100000-0000-0000-0000-000000000001' $$,
  'A reviewer can still state that it did not arrive');

-- ---- Countable causes -----------------------------------------------------
select throws_like($$ update public.inbox_items set info_causes = array['boq','bulldozer'] where id = '7e100000-0000-0000-0000-000000000002' $$,
  '%inbox_items_info_causes_known%',
  'A cause outside missingIntakeFields()''s vocabulary is refused, so the override count cannot be polluted');

select lives_ok($$ update public.inbox_items set info_causes = array['boq','drawings'] where id = '7e100000-0000-0000-0000-000000000002' $$,
  'The keys the UI already computes are accepted');

-- ---- The gate's own rules -------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"7e000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}',true);

select throws_like($$ update public.inbox_items set review_state = 'need_information' where id = '7e100000-0000-0000-0000-000000000003' $$,
  'Need Information requires the missing items or a comment',
  'Asking for nothing is still refused');

select lives_ok($$ update public.inbox_items set review_state = 'need_information', info_causes = array['boq'],
  info_responsible_id = '7e000000-0000-0000-0000-000000000002', info_due_date = current_date - 3,
  info_requested_at = now() - interval '5 days' where id = '7e100000-0000-0000-0000-000000000003' $$,
  'Ticking a cause is enough — the reviewer need not also retype it as prose');

-- The third outcome.
select throws_like($$ update public.inbox_items set review_state = 'approved_for_pricing' where id = '7e100000-0000-0000-0000-000000000004' $$,
  'Approving without a BOQ needs the pricing assumption%',
  'Pricing with no BOQ cannot pass silently');

select lives_ok($$ update public.inbox_items set review_state = 'approved_for_pricing', info_causes = array['boq'],
  pricing_assumption = 'No BOQ received; priced as a unit rate per sign type.' where id = '7e100000-0000-0000-0000-000000000004' $$,
  'It passes once the assumption is on the record — PHC''s own recorded practice, now captured');

select is((select info_causes from public.inbox_items where id = '7e100000-0000-0000-0000-000000000004'), array['boq'],
  'The cause survives approval: the price book must know the tender was priced with a gap open');

select lives_ok($$ update public.inbox_items set has_boq = true, review_state = 'approved_for_pricing' where id = '7e100000-0000-0000-0000-000000000005' $$,
  'A complete package approves with no assumption required — the gate stays out of the way');

-- ---- Escalation on no reply ----------------------------------------------
-- Item 3 above is overdue by 3 days with no resubmission. Item 6 was asked and
-- answered, so it must not escalate even though its date has passed.
reset role;
update public.inbox_items
   set review_state = 'need_information', info_causes = array['drawings'],
       info_responsible_id = '7e000000-0000-0000-0000-000000000002',
       info_due_date = current_date - 2, info_requested_at = now() - interval '4 days',
       resubmitted_at = now() - interval '1 day'
 where id = '7e100000-0000-0000-0000-000000000006';

select lives_ok($$ select public.run_sales_automations('test') $$, 'The automation pass runs');

select is(
  (select array_agg(f.linked_record_id::text order by f.linked_record_id::text)
     from public.opportunity_flags f
    where f.linked_record_type = 'inbox_item'
      and f.condition_key like 'intake_info_overdue:%'),
  array['7e100000-0000-0000-0000-000000000003'],
  'Only the unanswered request escalates: an answered one is not overdue, however old its due date');

select * from finish();
rollback;
