-- Target research: spend ledger, item store, claim, ingest, gate, accept, archive, grants.
-- Users (9e prefix): 1 bd_manager and 2 salesperson, both Daily 10 owners.
begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', ('9e000000-0000-0000-0000-00000000000' || n)::uuid,
       'authenticated','authenticated','rt-user' || n || '+test@phc-sa.com', now(),
       '{"provider":"email","providers":["email"]}','{}', now(), now()
  from generate_series(1,2) n;
update public.profiles set status = 'active' where id::text like '9e000000-%';
insert into public.user_roles (user_id, role) values
  ('9e000000-0000-0000-0000-000000000001','bd_manager'),
  ('9e000000-0000-0000-0000-000000000002','salesperson');
delete from public.target_daily_owners;
insert into public.target_daily_owners (owner_id) values
  ('9e000000-0000-0000-0000-000000000001'), ('9e000000-0000-0000-0000-000000000002');
insert into public.companies (id, name, company_type) values
  ('9e100000-0000-0000-0000-000000000001','rt Builder Co','main_contractor');
insert into public.research_queries (id, kind, query, lang) values
  ('9e200000-0000-0000-0000-000000000001','news_rss','"ترسية عقد" فندق','ar');
select set_config('request.jwt.claims', '', true);

-- ── helpers ──
select is(public.normalize_project_key('مشروع أبراج الرياض'), public.normalize_project_key('ابراج الرياض'),
  'Arabic folding: hamza forms and the word مشروع do not make two projects');
select is(public.normalize_project_key('Four Seasons Jeddah — Project'), public.normalize_project_key('FOUR SEASONS JEDDAH'),
  'Case, punctuation and "project" do not make two projects');

-- ── spend ledger ──
select is(public.research_reserve('ai', 1), null, 'Research is off until Mo switches it on: nothing can be reserved');
update public.research_settings set active = true;
select isnt(public.research_reserve('apify', 10), null, 'Switched on, a reservation inside the cap is granted');
select is(public.research_spend_month(), 10::numeric, 'An open reservation counts against the month');
select is(public.research_reserve('apify', 140), null, 'A reservation that would leave under $1 is refused');
select public.research_settle((select id from public.research_runs where reserved_usd = 10), 3, true, 50);
select is(public.research_spend_month(), 3::numeric, 'A settled run books what it cost');
select public.research_settle(public.research_reserve('apify', 5), null, false);
select is(public.research_spend_month(), 8::numeric, 'A failed run books its whole reservation');
select public.research_release(public.research_reserve('apify', 2));
select is(public.research_spend_month(), 8::numeric, 'A refused run (4xx) books nothing');

-- ── store ──
select is(public.research_store_items('9e200000-0000-0000-0000-000000000001', '[
  {"url":"https://a.example/1","title":"rt Grand Hotel Riyadh contract awarded","publisher_host":"a.example","published_at":"2026-12-14T08:00:00Z"},
  {"url":"https://b.example/9","title":"rt Grand Hotel Riyadh contract awarded","publisher_host":"b.example","published_at":"2026-12-14T09:00:00Z"},
  {"url":"https://a.example/2","title":"rt Sports results","publisher_host":"a.example","published_at":"2026-12-13T08:00:00Z"},
  {"url":"javascript:alert(1)","title":"rt bad link"}]'::jsonb), 2,
  'One story from two publishers is one item; a non-http link is dropped');
select is(public.research_store_items('9e200000-0000-0000-0000-000000000001',
  '[{"url":"https://a.example/1","title":"rt Grand Hotel Riyadh contract awarded"}]'::jsonb), 0,
  'An item already seen is not stored twice');

-- ── claim ──
select is((select count(*)::int from public.research_claim(10)), 2, 'Classify claims the new items');
select is((select count(*)::int from public.research_claim(10)), 0, 'A second, overlapping run gets nothing already claimed');

-- ── ingest ──
select is(public.research_ingest((select id from public.research_items where title = 'rt Sports results'),
  '{"relevant":false,"reason_code":"not_a_project","project_name":null,"confidence":"high"}'), 'irrelevant',
  'Not a project: the item is kept as irrelevant with its reason, no lead');
select is(public.research_ingest((select id from public.research_items where url = 'https://a.example/1'),
  '{"relevant":true,"reason_code":"ok","project_name":"rt Grand Hotel","owner_company":"rt Owner","contractor_company":"rt Builder Co",
    "city":"Riyadh","stage":"structure","confidence":"high"}'), 'lead', 'A relevant new project becomes a lead');
select results_eq($$ select lead_stage::text, source, created_by is null, company_id is null,
                            extra_data #>> '{research,suggested_company_id}'
                       from public.leads where project_name = 'rt Grand Hotel' $$,
  $$ values ('detected', 'research:news', true, true, '9e100000-0000-0000-0000-000000000001') $$,
  'It waits for review (detected), cites an approved source, has no human author, and only suggests the company');
select ok((select owner_id from public.leads where project_name = 'rt Grand Hotel') in
  ('9e000000-0000-0000-0000-000000000001', '9e000000-0000-0000-0000-000000000002'),
  'The owner comes from the Daily 10 owner rule');

select public.research_store_items('9e200000-0000-0000-0000-000000000001', '[
  {"url":"https://c.example/3","title":"rt Grand Hotel Riyadh begins structure","published_at":"2026-12-15T08:00:00Z"},
  {"url":"https://c.example/4","title":"rt Seaside Resort phase awarded","published_at":"2026-12-15T07:00:00Z"},
  {"url":"https://c.example/5","title":"rt Grand Hotels Riyadh tower","published_at":"2026-12-15T06:00:00Z"},
  {"url":"https://c.example/6","title":"rt Garbled story","published_at":"2026-12-15T05:00:00Z"},
  {"url":"https://c.example/7","title":"rt Outage story","published_at":"2026-12-15T04:00:00Z"}]'::jsonb);
select count(*) from public.research_claim(10);
select is(public.research_ingest((select id from public.research_items where url = 'https://c.example/3'),
  '{"relevant":true,"reason_code":"ok","project_name":"rt Grand Hotel","city":"Riyadh","confidence":"medium"}'), 'merged',
  'Same project and city as an open lead: the find is merged as evidence');
select is((select jsonb_array_length(extra_data #> '{research,evidence}') from public.leads where project_name = 'rt Grand Hotel'), 2,
  'The lead now carries both evidence links');
select is(public.research_ingest((select id from public.research_items where url = 'https://c.example/4'),
  '{"relevant":false,"reason_code":"too_early","project_name":"rt Seaside Resort","city":"Jeddah","stage":"awarded","confidence":"high"}'), 'lead',
  'Too early is kept, not discarded');
select ok((select next_touch_on > current_date + 200 from public.leads where project_name = 'rt Seaside Resort'),
  'A too-early find comes back when signage timing arrives');
select is(public.research_ingest((select id from public.research_items where url = 'https://c.example/5'),
  '{"relevant":true,"reason_code":"ok","project_name":"rt Grand Hotels","city":"Dammam","confidence":"low"}'), 'lead',
  'A similar name in another city is a new lead, not a merge');
select is((select extra_data #>> '{research,possible_duplicates,0,name}' from public.leads where project_name = 'rt Grand Hotels'),
  'rt Grand Hotel', 'and it is flagged as a possible duplicate of the first');
select is(public.research_ingest((select id from public.research_items where url = 'https://c.example/6'),
  '{"relevant":true,"reason_code":"made_up","project_name":"x","confidence":"sure"}'), 'invalid',
  'Output outside the schema is refused again in SQL');
select results_eq($$ select status, attempts from public.research_items where url = 'https://c.example/6' $$,
  $$ values ('new', 1) $$, 'and spends one attempt');
select public.research_item_failed((select id from public.research_items where url = 'https://c.example/7'), true);
select results_eq($$ select status, attempts, retry_after > now() from public.research_items where url = 'https://c.example/7' $$,
  $$ values ('new', 0, true) $$, 'A provider outage spends no attempt; the item waits');

-- ── gate ──
update public.research_settings set daily_lead_cap = 3;
select is(public.research_gate(), 'daily_leads', 'After today''s lead cap, classify stops');
select is((select count(*)::int from public.research_claim(10)), 0, 'and claims nothing');

-- ── accept ──
select set_config('request.jwt.claims',
  json_build_object('sub', owner_id, 'role', 'authenticated')::text, true)
  from public.leads where project_name = 'rt Grand Hotel';
set local role authenticated;
select throws_ok($$ select public.research_accept((select id from public.leads where project_name = 'rt Grand Hotel'), 'structure', '', null) $$,
  '23514', null, 'Accept needs a contractor');
select lives_ok($$ select public.research_accept((select id from public.leads where project_name = 'rt Grand Hotel'), 'structure',
  'rt Builder Co', '9e100000-0000-0000-0000-000000000001') $$, 'The owner accepts with stage, contractor and the confirmed company');
select throws_ok($$ select public.research_ingest(gen_random_uuid(), '{}') $$, '42501', null,
  'A person cannot call the ingest function');
reset role;
select results_eq($$ select lead_stage::text, company_id, reviewed_by is not null from public.leads where project_name = 'rt Grand Hotel' $$,
  $$ values ('research', '9e100000-0000-0000-0000-000000000001'::uuid, true) $$,
  'Accepted: research stage, company set, reviewer recorded (now Daily 10-eligible)');

select * from finish();
rollback;
