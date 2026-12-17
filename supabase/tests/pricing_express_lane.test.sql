-- Express lane (Mo, 2026-12-17): the system prices a new file from the price book,
-- Zayed (estimation + finance) types what the book cannot, edits, approves.
-- What must stay true: the approver is never the figure's author; Zayed can
-- approve the system's figure and cannot approve one he typed; the agent marker
-- cannot be written from a payload; the normal path's guards are untouched.
-- Users (e7 prefix): 1 rep, 2 Zayed (estimation + finance), 3 GM (Kalas),
-- 4 estimation only, 5 BD manager. Every session carries aal2.
begin;
create extension if not exists pgtap with schema extensions;
select plan(71);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', ('e7000000-0000-0000-0000-00000000000' || n)::uuid,
       'authenticated','authenticated','xl-user' || n || '+test@phc-sa.com', now(),
       '{"provider":"email","providers":["email"]}','{}', now(), now()
  from generate_series(1,5) n;
update public.profiles set status = 'active' where id::text like 'e7000000-%';
insert into public.user_roles (user_id, role) values
  ('e7000000-0000-0000-0000-000000000001','salesperson'),
  ('e7000000-0000-0000-0000-000000000002','estimation_manager'),
  ('e7000000-0000-0000-0000-000000000002','finance_manager'),
  ('e7000000-0000-0000-0000-000000000003','general_manager'),
  ('e7000000-0000-0000-0000-000000000004','estimation_manager'),
  ('e7000000-0000-0000-0000-000000000005','bd_manager');

-- Plain arithmetic: no logistics, 10% installation fallback, 25% default margin.
update public.logistics_rates set value = 0 where key in ('container_rate','customs_pct','clearing_fee','delivery_jeddah','delivery_riyadh');
update public.logistics_rates set value = 10 where key = 'install_fallback_pct';
update public.logistics_rates set value = 25 where key = 'default_margin_pct';

-- The price book: three tenders of identification signs, cost USD 10/20/30, selling SAR 300.
delete from public.price_book_lines;
insert into public.price_book_lines (id, tender_code, item_key, description, family, mount, illuminated,
  size_a_m, size_b_m, uom_class, supplier, quote_year, origin)
select ('e7100000-0000-0000-0000-00000000000' || n)::uuid, 'XL2600' || n, 'k', 'Room ID ' || n, 'identification',
       'wall', false, 0.3, 0.2, 'each', 'COSUN', 2026, 't'
  from generate_series(1,3) n;
insert into public.price_book_line_prices (line_id, source_path, rate_usd, rate_sar)
select ('e7100000-0000-0000-0000-00000000000' || n)::uuid, 'x.xlsx', 10 * n, 300
  from generate_series(1,3) n;

-- Deals 1..9, each with a BOQ revision. Deals 1,3,4,5: package review (the real start).
-- 6: express file in the selling build with a price the system set. 7: price under
-- review, system's figure. 8: price under review, Zayed typed the figure. 9: normal file at boq_frozen.
insert into public.opportunities (id, project_name, owner_id, created_by, sales_stage)
select ('e720000' || n || '-0000-0000-0000-000000000001')::uuid, 'xl-deal-' || n,
       'e7000000-0000-0000-0000-000000000001','e7000000-0000-0000-0000-000000000001','rfq_received'
  from generate_series(1,9) n;
insert into public.boqs (id, related_opportunity_id, title)
select ('e740000' || n || '-0000-0000-0000-000000000001')::uuid, ('e720000' || n || '-0000-0000-0000-000000000001')::uuid, 'xl-boq-' || n
  from generate_series(1,9) n;
insert into public.boq_revisions (id, boq_id, revision_number)
select ('e750000' || n || '-0000-0000-0000-000000000001')::uuid, ('e740000' || n || '-0000-0000-0000-000000000001')::uuid, 1
  from generate_series(1,9) n;
-- Deal 1: two lines the book knows (qty 10 and 5), one it does not (qty 1). Deals 3, 4, 5: one known line (qty 10).
insert into public.boq_lines (id, revision_id, line_number, sign_type, description, dimensions, unit, quantity) values
  ('e7510001-0000-0000-0000-000000000001','e7500001-0000-0000-0000-000000000001',1,'ID-02','Room identification sign','300 x 200 mm','No.',10),
  ('e7510001-0000-0000-0000-000000000002','e7500001-0000-0000-0000-000000000001',2,'ID-03','Room identification sign','300 x 200 mm','No.',5),
  ('e7510001-0000-0000-0000-000000000003','e7500001-0000-0000-0000-000000000001',3,'X-01','Bespoke sculpture',null,'LS',1),
  ('e7510003-0000-0000-0000-000000000001','e7500003-0000-0000-0000-000000000001',1,'ID-02','Room identification sign','300 x 200 mm','No.',10),
  ('e7510004-0000-0000-0000-000000000001','e7500004-0000-0000-0000-000000000001',1,'ID-02','Room identification sign','300 x 200 mm','No.',10),
  ('e7510005-0000-0000-0000-000000000001','e7500005-0000-0000-0000-000000000001',1,'ID-02','Room identification sign','300 x 200 mm','No.',10);
-- Frozen revisions for the fixtures that begin past package review.
update public.boq_revisions set frozen_at = now(), frozen_by = 'e7000000-0000-0000-0000-000000000002', status = 'verified'
 where id in (select ('e750000' || n || '-0000-0000-0000-000000000001')::uuid from generate_series(6,9) n);
insert into public.estimations (id, boq_revision_id, cost_total)
select ('e770000' || n || '-0000-0000-0000-000000000001')::uuid, ('e750000' || n || '-0000-0000-0000-000000000001')::uuid, 1000
  from generate_series(6,8) n;
insert into public.internal_prices (id, estimation_id, proposed_price, status, proposed_by, figure_set_by) values
  ('e7800006-0000-0000-0000-000000000001','e7700006-0000-0000-0000-000000000001', 1400, 'internal_price_proposed', null, null),
  ('e7800007-0000-0000-0000-000000000001','e7700007-0000-0000-0000-000000000001', 1400, 'gm_pending',              null, null),
  ('e7800008-0000-0000-0000-000000000001','e7700008-0000-0000-0000-000000000001', 1400, 'gm_pending',
     'e7000000-0000-0000-0000-000000000003','e7000000-0000-0000-0000-000000000002');
insert into public.pricing_files (id, opportunity_id, state, lane, boq_revision_id, estimation_id, internal_price_id)
select ('e760000' || n || '-0000-0000-0000-000000000001')::uuid, ('e720000' || n || '-0000-0000-0000-000000000001')::uuid,
       (case when n <= 5 then 'package_review' when n = 7 or n = 8 then 'price_review' when n = 9 then 'boq_frozen' else 'selling_build' end)::public.pricing_file_state,
       (case when n between 6 and 8 then 'express' else 'normal' end),
       ('e750000' || n || '-0000-0000-0000-000000000001')::uuid,
       case when n between 6 and 8 then ('e770000' || n || '-0000-0000-0000-000000000001')::uuid end,
       case when n between 6 and 8 then ('e780000' || n || '-0000-0000-0000-000000000001')::uuid end
  from generate_series(1,9) n;
-- The system's stamp on prices 6 and 7: what pricing_express_approve does, here from a fixture.
select set_config('pricing.express_price','e7800006-0000-0000-0000-000000000001',true);
update public.internal_prices set figure_set_agent = 'express_pricer' where id = 'e7800006-0000-0000-0000-000000000001';
select set_config('pricing.express_price','e7800007-0000-0000-0000-000000000001',true);
update public.internal_prices set figure_set_agent = 'express_pricer' where id = 'e7800007-0000-0000-0000-000000000001';
select set_config('pricing.express_price','',true);

-- ===== The fixture stamps are the agent's, and nobody else's =====
select results_eq($$ select figure_set_agent, figure_set_by from public.internal_prices where id = 'e7800007-0000-0000-0000-000000000001' $$,
  $$ values ('express_pricer'::text, null::uuid) $$, 'The system stamp: agent set, no person is the figure''s author');

-- ===== Who may start =====
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"e7000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.pricing_express_start('e7600001-0000-0000-0000-000000000001')$$, '42501', null, 'A rep cannot start the automatic price');
select set_config('request.jwt.claims','{"sub":"e7000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.pricing_express_start('e7600001-0000-0000-0000-000000000001')$$, '42501', null, 'Nor the GM: it is the pricer''s lane');
select set_config('request.jwt.claims','{"sub":"e7000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.pricing_express_start('e7600009-0000-0000-0000-000000000001')$$, 'P0001', null, 'It starts from package review only');

-- ===== Start: the system prices from the book =====
select lives_ok($$select public.pricing_express_start('e7600001-0000-0000-0000-000000000001')$$, 'Zayed starts the automatic price');
reset role;
select results_eq($$ select lane, state::text from public.pricing_files where id = 'e7600001-0000-0000-0000-000000000001' $$,
  $$ values ('express'::text, 'selling_build'::text) $$, 'The file is in the express lane, in the selling build, with no six-tab detour');
select results_eq($$ select count(*)::int, count(*) filter (where price_source = 'agent_prefill')::int, count(*) filter (where price_source is null)::int
                       from public.pricing_express_lines where file_id = 'e7600001-0000-0000-0000-000000000001' $$,
  $$ values (3, 2, 1) $$, 'Two lines priced from the book (agent_prefill), one with no evidence and no cost');
select results_eq($$ select q.source, q.vendor_id::text, q.status::text from public.supplier_quotes q
                      where q.boq_revision_id = 'e7500001-0000-0000-0000-000000000001' $$,
  $$ values ('agent_prefill'::text, '00000000-0000-4000-8000-00000e2ee551'::text, 'responses_received'::text) $$,
  'The proposal is one agent_prefill quote on the price-book vendor');
select results_eq($$ select l.unit_cost is not null, x.tenders from public.supplier_quote_lines l
                       join public.pricing_express_lines x on x.boq_line_id = l.boq_line_id
                      where l.boq_line_id = 'e7510001-0000-0000-0000-000000000001' $$,
  $$ values (true, 3) $$, 'A priced line carries its cost and the number of tenders behind it');
select is((select selling_price from public.pricing_file_lines where file_id = 'e7600001-0000-0000-0000-000000000001' and boq_line_id = 'e7510001-0000-0000-0000-000000000001'),
  3000.00::numeric, 'The line''s selling price is the book''s historical selling mid x quantity (300 x 10)');
select is((select selling_price from public.pricing_file_lines where file_id = 'e7600001-0000-0000-0000-000000000001' and boq_line_id = 'e7510001-0000-0000-0000-000000000003'),
  null::numeric, 'A line with no evidence has no typed selling price: the 25% margin rule applies');
select is((select after_value->>'lines_without_evidence' from public.audit_log where action = 'pricing_file.express_built' and after_value->>'file_id' = 'e7600001-0000-0000-0000-000000000001'),
  '1', 'The build is audited, with counts');
select ok(not exists (select 1 from public.audit_log where action = 'pricing_file.express_built' and after_value::text ~ 'unit_cost|total_cost'),
  'and the audit row carries no cost');

-- ===== The provenance guards still hold =====
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"e7000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$insert into public.supplier_quotes (boq_revision_id, vendor_id, currency, source)
  values ('e7500001-0000-0000-0000-000000000001','00000000-0000-4000-8000-00000e2ee551','SAR','agent_prefill')$$, '42501', null,
  'A client cannot write an agent_prefill quote');
select throws_ok($$insert into public.supplier_quotes (boq_revision_id, vendor_id, currency, source)
  values ('e7500003-0000-0000-0000-000000000001','00000000-0000-4000-8000-00000e2ee551','SAR','internal')$$, '42501', null,
  'and nobody can put a supplier quote on the price-book vendor');
select throws_ok($$select public.pricing_file_build_price('e7600001-0000-0000-0000-000000000001')$$, '42501', null,
  'Zayed cannot call the GM''s build himself');
select throws_ok($$select public.pricing_file_move('e7600009-0000-0000-0000-000000000001', 'selling_build')$$, 'P0001', null,
  'The express move is not a pricer move on the normal route');

-- ===== A line with no cost stops the file =====
select throws_ok($$select public.pricing_express_approve('e7600001-0000-0000-0000-000000000001', 1, 1, null)$$, 'P0001', null,
  'Approval is refused while a line has no cost');
reset role;
insert into public.pricing_extras_catalog (id, code, name_en, name_ar, unit, default_rate)
values ('e7900000-0000-0000-0000-000000000001','xl_crane','Crane','رافعة','lump',500);
insert into public.pricing_file_extras (id, file_id, catalog_id, rate, quantity)
values ('e7910000-0000-0000-0000-000000000001','e7600001-0000-0000-0000-000000000001','e7900000-0000-0000-0000-000000000001',500,1);

-- ===== The pricer types the cost =====
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"e7000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.pricing_express_set_cost('e7600001-0000-0000-0000-000000000001','e7510001-0000-0000-0000-000000000003',1000)$$, '42501', null,
  'A rep cannot type a cost');
select set_config('request.jwt.claims','{"sub":"e7000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.pricing_express_set_cost('e7600001-0000-0000-0000-000000000001','e7510001-0000-0000-0000-000000000003',-1)$$, '23514', null,
  'A cost cannot be negative');
select throws_ok($$select public.pricing_express_set_cost('e7600001-0000-0000-0000-000000000001','e7510003-0000-0000-0000-000000000001',50)$$, '23514', null,
  'A line of another file is refused');
select lives_ok($$select public.pricing_express_set_cost('e7600001-0000-0000-0000-000000000001','e7510001-0000-0000-0000-000000000003',1000)$$,
  'Zayed types the cost of the line the book has no evidence for');
reset role;
select results_eq($$ select price_source, unit_cost_sar, typed_by::text from public.pricing_express_lines
                      where file_id = 'e7600001-0000-0000-0000-000000000001' and boq_line_id = 'e7510001-0000-0000-0000-000000000003' $$,
  $$ values ('human'::text, 1000.00::numeric, 'e7000000-0000-0000-0000-000000000002'::text) $$, 'That line is now human, with who typed it');
select is((select price_source from public.pricing_express_lines where file_id = 'e7600001-0000-0000-0000-000000000001' and boq_line_id = 'e7510001-0000-0000-0000-000000000001'),
  'agent_prefill', 'The lines nobody touched stay agent_prefill');
select ok(not exists (select 1 from public.audit_log where action = 'pricing_file.express_cost_typed' and after_value ?| array['unit_cost','cost','value']),
  'Typing a cost is audited without the value');

-- ===== Open suggestions stop the approval; the totals must match what was seen =====
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"e7000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.pricing_express_approve('e7600001-0000-0000-0000-000000000001', 1, 1, null)$$, 'P0001', null,
  'A suggested extra left undecided stops the approval');
reset role;
update public.pricing_file_extras set status = 'dismissed', dismiss_reason = 'not needed', decided_at = now() where id = 'e7910000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"e7000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.pricing_express_approve('e7600001-0000-0000-0000-000000000001',
    (select total_selling + 1 from public.pricing_selling_totals where file_id = 'e7600001-0000-0000-0000-000000000001'),
    (select total_cost from public.pricing_selling_totals where file_id = 'e7600001-0000-0000-0000-000000000001'), null)$$, 'P0001', null,
  'A total the approver did not see is refused');
reset role;
select is((select state::text from public.pricing_files where id = 'e7600001-0000-0000-0000-000000000001'), 'selling_build',
  'A refused approval changes nothing');
select ok((select internal_price_id is null from public.pricing_files where id = 'e7600001-0000-0000-0000-000000000001'), 'and leaves no price behind');

-- ===== Who may approve =====
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"e7000000-0000-0000-0000-000000000004","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.pricing_express_approve('e7600001-0000-0000-0000-000000000001', 1, 1, null)$$, '42501', null,
  'Estimation alone cannot approve: it is finance''s');
select set_config('request.jwt.claims','{"sub":"e7000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.pricing_express_approve('e7600001-0000-0000-0000-000000000001', 1, 1, null)$$, '42501', null,
  'Nor the GM, who is not a pricer');

-- ===== Zayed approves the system's price =====
select set_config('request.jwt.claims','{"sub":"e7000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select lives_ok($$select public.pricing_express_approve('e7600001-0000-0000-0000-000000000001',
    (select total_selling from public.pricing_selling_totals where file_id = 'e7600001-0000-0000-0000-000000000001'),
    (select total_cost from public.pricing_selling_totals where file_id = 'e7600001-0000-0000-0000-000000000001'), null)$$,
  'Zayed approves the system''s price');
reset role;
select is((select state::text from public.pricing_files where id = 'e7600001-0000-0000-0000-000000000001'), 'approved', 'The file is approved');
select results_eq($$ select p.status::text, p.figure_set_agent, p.figure_set_by, p.proposed_by, p.gm_decided_by, p.finance_reviewed_by::text
                       from public.internal_prices p join public.pricing_files f on f.internal_price_id = p.id
                      where f.id = 'e7600001-0000-0000-0000-000000000001' $$,
  $$ values ('gm_approved'::text, 'express_pricer'::text, null::uuid, null::uuid, null::uuid, 'e7000000-0000-0000-0000-000000000002'::text) $$,
  'The figure''s author is the agent, not Zayed, though he clicked; he is the reviewer; no GM decided');
select results_eq($$ select after_value->>'lines', after_value->>'lines_from_book', after_value->>'lines_typed_by_approver'
                       from public.audit_log where action = 'pricing_file.express_approved' and after_value->>'file_id' = 'e7600001-0000-0000-0000-000000000001' $$,
  $$ values ('3'::text, '2'::text, '1'::text) $$, 'The approval is audited with how many lines the approver typed');
select is((select count(*)::int from public.price_book_decisions where file_id = 'e7600001-0000-0000-0000-000000000001'), 1,
  'Only the line a person typed is kept as an observation; the system''s own proposals never become evidence');
select is((select count(*)::int from public.notifications where notification_type = 'pricing_price_review' and recipient_user_id = 'e7000000-0000-0000-0000-000000000002'
            and metadata->>'pricing_file_id' = 'e7600001-0000-0000-0000-000000000001'), 0,
  'Finance is not told to review a price it just approved');
select ok(exists (select 1 from public.notifications where notification_type = 'pricing_price_approved' and recipient_user_id = 'e7000000-0000-0000-0000-000000000005'),
  'The BD manager is told to issue the quotation');
select is((select count(*)::int from public.pricing_file_events where file_id = 'e7600001-0000-0000-0000-000000000001'), 4,
  'Every move is in the file log: frozen, selling build, price review, approved');

-- ===== Separation of duties, at the database =====
-- 6: the system's figure, proposed, in the selling build. A human who changes the figure becomes its author.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"e7000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select lives_ok($$update public.internal_prices set figure_set_agent = null, figure_set_by = null where id = 'e7800006-0000-0000-0000-000000000001'$$,
  'A payload that tries to wipe or set the stamps goes through ...');
select results_eq($$ select figure_set_agent, figure_set_by from public.internal_prices where id = 'e7800006-0000-0000-0000-000000000001' $$,
  $$ values ('express_pricer'::text, null::uuid) $$, '... and changes nothing: the stamps come from the guard');
select lives_ok($$update public.internal_prices set proposed_price = 1500 where id = 'e7800006-0000-0000-0000-000000000001'$$,
  'Zayed edits the system''s figure by hand');
select results_eq($$ select figure_set_agent, figure_set_by::text from public.internal_prices where id = 'e7800006-0000-0000-0000-000000000001' $$,
  $$ values (null::text, 'e7000000-0000-0000-0000-000000000002'::text) $$, 'It is his figure now: the agent marker is gone');
select set_config('request.jwt.claims','{"sub":"e7000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}',true);
select lives_ok($$update public.internal_prices set status = 'gm_pending' where id = 'e7800006-0000-0000-0000-000000000001'$$,
  'Kalas proposes it as the normal path does');
select set_config('request.jwt.claims','{"sub":"e7000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$update public.internal_prices set status = 'gm_approved' where id = 'e7800006-0000-0000-0000-000000000001'$$, '42501', null,
  'Zayed cannot approve a figure he typed');
-- 8: Zayed typed the figure in the normal way; the file even sits in the express lane.
select throws_ok($$update public.internal_prices set status = 'gm_approved' where id = 'e7800008-0000-0000-0000-000000000001'$$, '42501', null,
  'Zayed cannot approve a price he typed himself, express file or not');
-- 7: the system's figure, under review.
select set_config('request.jwt.claims','{"sub":"e7000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$update public.internal_prices set status = 'gm_approved' where id = 'e7800007-0000-0000-0000-000000000001'$$, '42501', null,
  'The GM cannot approve the system''s figure: finance reviews it');
select set_config('request.jwt.claims','{"sub":"e7000000-0000-0000-0000-000000000004","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$update public.internal_prices set status = 'gm_approved' where id = 'e7800007-0000-0000-0000-000000000001'$$, '42501', null,
  'Nor estimation without finance');
select set_config('request.jwt.claims','{"sub":"e7000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select lives_ok($$update public.internal_prices set status = 'gm_approved' where id = 'e7800007-0000-0000-0000-000000000001'$$,
  'Zayed CAN approve the system''s figure');
reset role;
select is((select state::text from public.pricing_files where id = 'e7600007-0000-0000-0000-000000000001'), 'approved', 'and the file follows it');

-- ===== The ceiling is the GM's, and it holds =====
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"e7000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select lives_ok($$select public.pricing_express_start('e7600003-0000-0000-0000-000000000001')$$, 'Deal 3 starts the automatic price');
select throws_ok($$update public.logistics_rates set value = 100000000 where key = 'express_max_file_value_sar'$$, '42501', null,
  'Finance cannot raise the limit of the lane it approves in');
reset role;
select set_config('request.jwt.claims','',true);
update public.logistics_rates set value = 1000 where key = 'express_max_file_value_sar';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"e7000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.pricing_express_approve('e7600003-0000-0000-0000-000000000001',
    (select total_selling from public.pricing_selling_totals where file_id = 'e7600003-0000-0000-0000-000000000001'),
    (select total_cost from public.pricing_selling_totals where file_id = 'e7600003-0000-0000-0000-000000000001'), null)$$, 'P0001', null,
  'A file above the limit must use the normal path');
select set_config('request.jwt.claims','{"sub":"e7000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}',true);
select lives_ok($$update public.logistics_rates set value = 500000 where key = 'express_max_file_value_sar'$$, 'The GM can change the limit');

-- ===== Below the floor needs the approver's own reason =====
reset role;
insert into public.margin_policies (min_margin_pct, effective_from, rationale) values (30, now() - interval '1 day', 'xl floor');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"e7000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select lives_ok($$select public.pricing_express_set_cost('e7600003-0000-0000-0000-000000000001','e7510003-0000-0000-0000-000000000001',280)$$,
  'Zayed corrects a line''s cost upward: the historical selling price now leaves a thin margin');
select throws_ok($$select public.pricing_express_approve('e7600003-0000-0000-0000-000000000001',
    (select total_selling from public.pricing_selling_totals where file_id = 'e7600003-0000-0000-0000-000000000001'),
    (select total_cost from public.pricing_selling_totals where file_id = 'e7600003-0000-0000-0000-000000000001'), null)$$, '23514', null,
  'Below the floor, no approval without a justification');
select lives_ok($$select public.pricing_express_approve('e7600003-0000-0000-0000-000000000001',
    (select total_selling from public.pricing_selling_totals where file_id = 'e7600003-0000-0000-0000-000000000001'),
    (select total_cost from public.pricing_selling_totals where file_id = 'e7600003-0000-0000-0000-000000000001'), 'Strategic client; the book rate was stale')$$,
  'With the approver''s justification it goes through');
reset role;
select results_eq($$ select p.below_floor_justification, p.figure_set_agent, p.figure_set_by from public.internal_prices p
                       join public.pricing_files f on f.internal_price_id = p.id where f.id = 'e7600003-0000-0000-0000-000000000001' $$,
  $$ values ('Strategic client; the book rate was stale'::text, 'express_pricer'::text, null::uuid) $$,
  'The justification is Zayed''s words; the figure is still the system''s');
select is((select after_value->>'below_floor_justified' from public.audit_log where action = 'pricing_file.express_approved' and after_value->>'file_id' = 'e7600003-0000-0000-0000-000000000001'),
  'true', 'and the audit row says the floor was justified');
update public.margin_policies set effective_to = now() where rationale = 'xl floor';

-- ===== The BOQ changes after the automatic price: back to package review =====
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"e7000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select lives_ok($$select public.pricing_express_start('e7600004-0000-0000-0000-000000000001')$$, 'Deal 4 starts the automatic price');
reset role;
update public.boq_revisions set is_current = false where id = 'e7500004-0000-0000-0000-000000000001';
insert into public.boq_revisions (id, boq_id, revision_number) values ('e7500004-0000-0000-0000-000000000002','e7400004-0000-0000-0000-000000000001',2);
update public.boq_revisions set superseded_by = 'e7500004-0000-0000-0000-000000000002', superseded_at = now() where id = 'e7500004-0000-0000-0000-000000000001';
select results_eq($$ select state::text, lane from public.pricing_files where id = 'e7600004-0000-0000-0000-000000000001' $$,
  $$ values ('package_review'::text, 'normal'::text) $$, 'A replaced BOQ sends the file back to package review');
select results_eq($$ select (select count(*)::int from public.supplier_quotes where boq_revision_id = 'e7500004-0000-0000-0000-000000000001' and status = 'cancelled'),
                           (select count(*)::int from public.pricing_express_lines where file_id = 'e7600004-0000-0000-0000-000000000001') $$,
  $$ values (1, 0) $$, 'The system''s quote is cancelled (kept on record) and its lines cleared');
select is((select after_value->>'why' from public.audit_log where action = 'pricing_file.express_left' and after_value->>'file_id' = 'e7600004-0000-0000-0000-000000000001'),
  'boq_replaced', 'and it is audited');

-- ===== Leaving the lane, for the normal path =====
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"e7000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select lives_ok($$select public.pricing_express_start('e7600005-0000-0000-0000-000000000001')$$, 'Deal 5 starts the automatic price');
select throws_ok($$select public.pricing_express_leave('e7600005-0000-0000-0000-000000000001', '  ')$$, '23514', null, 'Leaving needs a reason');
select throws_ok($$select public.pricing_express_leave('e7600009-0000-0000-0000-000000000001', 'x')$$, 'P0001', null, 'A normal file has no lane to leave');
select lives_ok($$select public.pricing_express_leave('e7600005-0000-0000-0000-000000000001', 'Client asked for supplier prices')$$, 'Zayed leaves the lane');
select lives_ok($$select public.pricing_file_move('e7600005-0000-0000-0000-000000000001', 'at_supplier')$$, 'and the normal path continues from the frozen BOQ');
reset role;
select results_eq($$ select f.lane, (select count(*)::int from public.supplier_quotes q where q.boq_revision_id = f.boq_revision_id and q.status <> 'cancelled') from public.pricing_files f
                      where f.id = 'e7600005-0000-0000-0000-000000000001' $$,
  $$ values ('normal'::text, 0) $$, 'The lane is normal again and no live system quote remains for a supplier to be mixed with');

-- ===== Reading =====
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"e7000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}',true);
select is((select count(*)::int from public.pricing_express_lines), 0, 'The deal''s own salesperson reads no express line (they carry cost)');
select set_config('request.jwt.claims','{"sub":"e7000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select cmp_ok((select count(*)::int from public.pricing_express_lines), '>', 0, 'A pricer does');

reset role;
select * from finish();
rollback;
