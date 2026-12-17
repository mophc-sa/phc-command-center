-- The AI tender-file reader: staging, idempotency, verification, cross-checks, apply through the existing RPCs,
-- RLS and supplier isolation. Test user UUIDs use the 9c prefix. Every session carries aal2.
-- Needs 20261217100000, 20261217130000 and 20261218100000 (the local database may not have them yet).
begin;
create extension if not exists pgtap with schema extensions;
select plan(59);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', ('9c000000-0000-0000-0000-00000000000' || n)::uuid,
       'authenticated','authenticated','tr-user' || n || '+test@phc-sa.com', now(),
       '{"provider":"email","providers":["email"]}','{}', now(), now()
  from generate_series(1,4) n;
update public.profiles set status = 'active' where id::text like '9c000000-%';
insert into public.user_roles (user_id, role) values
  ('9c000000-0000-0000-0000-000000000001','salesperson'),
  ('9c000000-0000-0000-0000-000000000002','estimation_manager'),
  ('9c000000-0000-0000-0000-000000000002','finance_manager'),
  ('9c000000-0000-0000-0000-000000000003','general_manager');
insert into public.vendors (id, name) values ('9c100000-0000-0000-0000-000000000001','tr-vendor');
set local session_replication_role = replica;
update public.profiles set vendor_id = '9c100000-0000-0000-0000-000000000001' where id = '9c000000-0000-0000-0000-000000000004';
insert into public.user_roles (user_id, role) values ('9c000000-0000-0000-0000-000000000004','supplier');
set local session_replication_role = origin;

-- Deal 1 (the main one) with one existing BOQ line; deal 2 for the cap test.
insert into public.opportunities (id, project_name, owner_id, created_by, sales_stage)
select ('9c20000' || n || '-0000-0000-0000-000000000001')::uuid, 'tr-deal-' || n,
       '9c000000-0000-0000-0000-000000000001','9c000000-0000-0000-0000-000000000001','rfq_received'
  from generate_series(1,2) n;
insert into public.boqs (id, related_opportunity_id, title) values ('9c400001-0000-0000-0000-000000000001','9c200001-0000-0000-0000-000000000001','tr-boq');
insert into public.boq_revisions (id, boq_id, revision_number) values ('9c500001-0000-0000-0000-000000000001','9c400001-0000-0000-0000-000000000001',1);
insert into public.boq_lines (id, revision_id, line_number, sort_order, sign_type, quantity, unit) values
  ('9c700001-0000-0000-0000-000000000001','9c500001-0000-0000-0000-000000000001',1,1,'Wall A1',2,'nos');
insert into public.pricing_files (id, opportunity_id, state, boq_revision_id) values
  ('9c600001-0000-0000-0000-000000000001','9c200001-0000-0000-0000-000000000001','package_review','9c500001-0000-0000-0000-000000000001'),
  ('9c600002-0000-0000-0000-000000000001','9c200002-0000-0000-0000-000000000001','package_review',null);
-- Documents: 1 BOQ sheet, 2 specification pdf, 3 drawing pdf, 4 the same BOQ as a second sheet, 5 a file of another deal.
insert into public.documents (id, storage_bucket, storage_path, original_filename, mime_type, size_bytes, checksum, doc_type, uploaded_by)
select ('9c90000' || n || '-0000-0000-0000-000000000001')::uuid, 'attachments', 'opportunity/9c/' || n || '.bin', 'tr-' || n || '.bin',
       'application/octet-stream', 1000, repeat('b', 64), 'drawing', '9c000000-0000-0000-0000-000000000001'
  from generate_series(1,5) n;
insert into public.document_links (document_id, entity_type, entity_id, linked_by)
select ('9c90000' || n || '-0000-0000-0000-000000000001')::uuid, 'opportunity', '9c200001-0000-0000-0000-000000000001', '9c000000-0000-0000-0000-000000000001'
  from generate_series(1,4) n;
insert into public.document_links (document_id, entity_type, entity_id, linked_by)
values ('9c900005-0000-0000-0000-000000000001', 'opportunity', '9c200002-0000-0000-0000-000000000001', '9c000000-0000-0000-0000-000000000001');
create temp table tr_ref (k text, v text);
grant all on tr_ref to authenticated;

-- ---- The key (mirrors normKey in tender-read.ts: KEY_VECTORS) ---------------------------------------
select is((select array_agg(public.tender_norm_key(v) order by o) from (values
    (1, 'A-101 / Rev.2'), (2, '  dwg  no. 12-B '), (3, 'S' || chr(8203) || '-0' || chr(160) || '7'), (4, ''), (5, '---'),
    (6, 'A' || chr(1633) || chr(1634))) t(o, v)),
  array['a101rev2','dwgno12b','s07','','','a12'], 'tender_norm_key gives the same keys as normKey, Arabic-Indic digits included');
select is((select has_function_privilege('authenticated', 'public.tender_norm_key(text)', 'EXECUTE')
        or has_function_privilege('authenticated', 'public.tender_read_chunk_access(uuid,uuid)', 'EXECUTE')),
  false, 'The key helper and the orchestrator access check are not callable by clients');

-- ---- The switch ----------------------------------------------------------------------------------------
select is((select mode from public.tender_reader_settings), 'off', 'The reader is off by default');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"9c000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.tender_read_start('9c600001-0000-0000-0000-000000000001','[]','[]','v1')$$, 'P0001', null, 'A pricer cannot start a reading while the reader is off');
select throws_ok($$select public.tender_reader_set_mode('live')$$, '42501', null, 'A pricer is not the GM: the switch is refused');
select set_config('request.jwt.claims','{"sub":"9c000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.tender_reader_set_mode('sometimes')$$, '23514', null, 'An unknown mode is refused');
select is(public.tender_reader_set_mode('live'), 'live', 'The GM switches it on');

-- ---- Start ----------------------------------------------------------------------------------------------
select set_config('request.jwt.claims','{"sub":"9c000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.tender_read_start('9c600001-0000-0000-0000-000000000001','[]','[]','v1')$$, '42501', null, 'A rep cannot start a reading');
select set_config('request.jwt.claims','{"sub":"9c000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.tender_read_start('9c600001-0000-0000-0000-000000000001',
  '[{"document_id":"9c900005-0000-0000-0000-000000000001","name":"x","kind":"boq","status":"ok"}]','[]','v1')$$, '23514', null,
  'A file of another deal is refused');
select throws_ok($$select public.tender_read_start('9c600001-0000-0000-0000-000000000001','[]',
  jsonb_build_array(jsonb_build_object('seq',0,'document_id','9c900001-0000-0000-0000-000000000001','locator','S!R2','text',repeat('x',9001))),'v1')$$,
  '23514', null, 'A chunk over 9000 characters is refused');

create temp table tr_in (files jsonb, chunks jsonb);
grant all on tr_in to authenticated;
insert into tr_in values (
  jsonb_build_array(
    jsonb_build_object('document_id','9c900001-0000-0000-0000-000000000001','name','BOQ signage.xlsx','kind','boq','status','ok','rows',3),
    jsonb_build_object('document_id','9c900002-0000-0000-0000-000000000001','name','Specification.pdf','kind','specification','status','ok','pages',2),
    jsonb_build_object('document_id','9c900003-0000-0000-0000-000000000001','name','A-101 Ground floor plan IFC.pdf','kind','drawing','status','ok',
                       'title_text','Project X  Ground floor plan  Drawing No A-101 Rev 2'),
    jsonb_build_object('document_id','9c900004-0000-0000-0000-000000000001','name','BOQ copy.xlsx','kind','boq','status','ok')),
  jsonb_build_array(
    jsonb_build_object('seq',0,'document_id','9c900001-0000-0000-0000-000000000001','locator','Sheet1!R2-R3',
      'text','R2: Sign type=P1 Pylon | Qty=4 | Unit=nos | Finish=powder coated RAL 9016' || chr(10) || 'R3: Sign type=Wall A1 | Qty=2 | Unit=nos | Remark=with 32 inch LED screen',
      'det_lines', jsonb_build_array(
        jsonb_build_object('sign_type','P1 Pylon','quantity',4,'unit','nos','quote','R2: Sign type=P1 Pylon | Qty=4 | Unit=nos','source','R2',
          'finish', jsonb_build_object('value','powder coated RAL 9016','quote','Finish=powder coated RAL 9016')),
        jsonb_build_object('sign_type','Wall A1','quantity',2,'unit','nos','quote','R3: Sign type=Wall A1 | Qty=2 | Unit=nos','source','R3',
          'has_screen', jsonb_build_object('value',true,'quote','Remark=with 32 inch LED screen')))),
    jsonb_build_object('seq',1,'document_id','9c900002-0000-0000-0000-000000000001','locator','p1-p2',
      'text','[p1] Item 5: Totem with LED screen, 2 nos, see drawing A-101. Item 6: Gate sign, 1 no, see drawing Z-999. Item 7: Pylon, 3 nos. Painted white.'
             || chr(10) || '[p2] Drawing list: A-101 Ground floor plan; Z-999 Gate detail'),
    jsonb_build_object('seq',2,'document_id','9c900004-0000-0000-0000-000000000001','locator','Sheet1!R2-R2',
      'text','R2: Sign type=P1 Pylon | Qty=4 | Unit=nos',
      'det_lines', jsonb_build_array(
        jsonb_build_object('sign_type','p1  pylon','quantity',4,'unit','Nos.','quote','R2: Sign type=P1 Pylon | Qty=4 | Unit=nos','source','R2'))),
    jsonb_build_object('seq',3,'document_id','9c900002-0000-0000-0000-000000000001','locator','p3',
      'text','[p3] General conditions of the contract, payment terms and insurance.')));
insert into tr_ref select 'run', (public.tender_read_start('9c600001-0000-0000-0000-000000000001', files, chunks, 'tr-v1')->>'run_id') from tr_in;
select is((select count(*)::int from public.tender_read_runs where pricing_file_id = '9c600001-0000-0000-0000-000000000001'), 1, 'A reading is created');
select is((select string_agg(status, ',' order by seq) from public.tender_read_chunks), 'read,pending,read,pending',
  'Chunks read by code are read at once; the others wait for the model');
select is((select (files->0->>'name_key') || '|' || (files->2->>'name_key') || '|' || (files->2->>'title_key') from public.tender_read_runs),
  'boqsignagexlsx|a101groundfloorplanifcpdf|projectxgroundfloorplandrawingnoa101rev2', 'The server computes the name and title-block keys itself');
select is((select public.tender_read_start('9c600001-0000-0000-0000-000000000001', files, chunks, 'tr-v1')->>'run_id' from tr_in),
  (select v from tr_ref where k = 'run'), 'The same files and prompt version give the same run back (no new calls)');
select is((select count(*)::int from public.tender_read_runs), 1, '... and no second run exists');
select isnt((select public.tender_read_start('9c600001-0000-0000-0000-000000000001', files, chunks, 'tr-v2')->>'run_id' from tr_in),
  (select v from tr_ref where k = 'run'), 'A new prompt version is a new reading');
reset role;
delete from public.tender_read_runs where prompt_version = 'tr-v2';

-- ---- The model's output for the two model chunks (what ai-orchestrator stores after its own refinement) ----
insert into public.ai_agent_outputs (id, trace_id, agent_key, output_type, entity_type, entity_id, requested_by, structured_output)
select '9cd00001-0000-0000-0000-000000000001', gen_random_uuid(), 'tender_reader', 'staged_classification', 'tender_read_chunks', c.id,
       '9c000000-0000-0000-0000-000000000002',
       jsonb_build_object('stats', jsonb_build_object('dropped_unverified', 1, 'nulled_facts', 0, 'qty_unverified', 0, 'ref_dropped', 0),
         'notes', '[]'::jsonb,
         'drawings', jsonb_build_array(jsonb_build_object('ref','Z-999','title','Gate detail','quote','Z-999 Gate detail')),
         'lines', jsonb_build_array(
           jsonb_build_object('sign_type','Totem','quantity',2,'unit','nos','quote','Item 5: Totem with LED screen, 2 nos, see drawing A-101','source','p1','confidence',0.9,
             'has_screen', jsonb_build_object('value',true,'quote','Totem with LED screen'),
             'drawing_ref', jsonb_build_object('value','A 101','quote','see drawing A-101'), 'flags', '[]'::jsonb),
           jsonb_build_object('sign_type','Invented sign','quantity',9,'quote','Item 99: Invented sign, 9 nos','source','p1','confidence',0.99, 'flags', '[]'::jsonb),
           jsonb_build_object('sign_type','Gate sign','quantity',1,'unit','no','quote','Item 6: Gate sign, 1 no, see drawing Z-999','source','p1','confidence',0.8,
             'drawing_ref', jsonb_build_object('value','Z-999','quote','see drawing Z-999'),
             'finish', jsonb_build_object('value','chrome','quote','finished in chrome mirror'), 'flags', '[]'::jsonb),
           jsonb_build_object('sign_type','Pylon','quantity',3,'unit','nos','quote','Item 7: Pylon, 3 nos','source','p1','confidence',0.5,
             'flags', jsonb_build_array('qty_unverified'),
             'comply', jsonb_build_object('value', null, 'note', 'stated: painted white, confirm', 'quote', 'Painted white'))))
  from public.tender_read_chunks c where c.seq = 1;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"9c000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);

select is((select public.tender_read_finalize((select v::uuid from tr_ref where k = 'run'))->>'status'), 'reading', 'Finalising with a model chunk still waiting leaves the run reading');
select throws_ok($$select public.tender_read_chunk_result((select id from public.tender_read_chunks where seq = 1), (select id from public.tender_read_chunks where seq = 0), null)$$,
  '23514', null, 'An id that is not this reader''s output cannot be attached');
select throws_ok($$select public.tender_read_chunk_result((select id from public.tender_read_chunks where seq = 1), null, 'oops')$$,
  '23514', null, 'A failure needs a coded reason');
select lives_ok($$select public.tender_read_chunk_result((select id from public.tender_read_chunks where seq = 1), '9cd00001-0000-0000-0000-000000000001', null)$$,
  'The pricer records the model chunk''s output');
select lives_ok($$select public.tender_read_chunk_result((select id from public.tender_read_chunks where seq = 3), null, 'AI_PROVIDER_TIMEOUT')$$,
  'And the other chunk''s failure');

select is((select public.tender_read_finalize((select v::uuid from tr_ref where k = 'run'))->>'status'), 'ready', 'Finalising with nothing pending: the run is ready (a failed chunk is named, not hidden)');
select is((select stats->>'chunks_failed' || '|' || (stats->>'dropped_unverified') from public.tender_read_runs where id = (select v::uuid from tr_ref where k = 'run')),
  '1|2', 'The run says how many chunks failed and how many lines were dropped (one by the refiner, one by the server)');
select is((select count(*)::int from public.boq_line_proposals), 6, 'Six proposals: P1, Wall A1 (an update), the copy of P1, Totem, Gate sign and Pylon; the invented line is not one');
select is((select count(*)::int from public.boq_line_proposals where kind = 'update_line' and fields = '{"has_screen": true}'::jsonb and target_line_id = '9c700001-0000-0000-0000-000000000001'), 1,
  'A line already in the BOQ gets only the fact it lacks, as an update');
select is((select drawing_status || '|' || (drawing_document_id = '9c900003-0000-0000-0000-000000000001')::text from public.boq_line_proposals where fields->>'sign_type' = 'Totem'),
  'found|true', 'A drawing reference found in an attached drawing''s name or title block is found (and linked)');
select is((select drawing_status || '|' || coalesce(evidence->>'drawing_listed', '') from public.boq_line_proposals where fields->>'sign_type' = 'Gate sign'),
  'missing|true', 'A reference found nowhere is missing; the drawing list naming it is noted');
select is((select (fields ? 'finish')::text from public.boq_line_proposals where fields->>'sign_type' = 'Gate sign'), 'false', 'A fact whose quote is not in the text is not kept');
select is((select drawing_status from public.boq_line_proposals where fields->>'sign_type' = 'Pylon'), 'not_stated', 'A line with no reference is not reported as missing a drawing');
select is((select 'duplicate' = any (flags) and confidence <= 0.4 from public.boq_line_proposals where chunk_id = (select id from public.tender_read_chunks where seq = 2)), true,
  'The second copy of the same BOQ (another file) is flagged duplicate and kept out of bulk accept');
select is((select flags from public.boq_line_proposals where fields->>'sign_type' = 'Pylon'), array['qty_unverified'], 'The refiner''s flag is carried');
select is((select count(*)::int from public.boq_line_proposals where fields->>'sign_type' = 'Invented sign'), 0, 'A model line whose quote is not in the staged text never becomes a proposal');
select is((select public.tender_read_finalize((select v::uuid from tr_ref where k = 'run'))->>'new'), '0', 'Finalising again adds nothing');
select is((select count(*)::int from public.boq_line_proposals), 6, '... the proposals are the same six');

-- ---- Who sees it ---------------------------------------------------------------------------------------
select set_config('request.jwt.claims','{"sub":"9c000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}',true);
select is((select (select count(*) from public.tender_read_runs) + (select count(*) from public.tender_read_chunks) + (select count(*) from public.boq_line_proposals)), 0::bigint,
  'A salesperson reads no run, chunk or proposal');
select set_config('request.jwt.claims','{"sub":"9c000000-0000-0000-0000-000000000004","role":"authenticated","aal":"aal2"}',true);
select is((select (select count(*) from public.tender_read_runs) + (select count(*) from public.tender_read_chunks) + (select count(*) from public.boq_line_proposals) + (select count(*) from public.tender_reader_settings)), 0::bigint,
  'A supplier reads nothing of it');
select throws_ok($$select public.tender_read_finalize((select id from public.tender_read_runs limit 1))$$, '42501', null, 'A supplier cannot finalise (and every function refuses it: supplier_isolation_sweep)');
select set_config('request.jwt.claims','{"sub":"9c000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select is((select count(*)::int from public.boq_line_proposals), 6, 'A pricer reads them');
select throws_ok($$insert into public.boq_line_proposals (run_id, chunk_id, pricing_file_id, origin, fields, confidence, dedupe_key)
  select run_id, id, '9c600001-0000-0000-0000-000000000001', 'model', '{}', 0.5, 'x' from public.tender_read_chunks limit 1$$, '42501', null, 'Nobody inserts a proposal directly');

-- ---- Apply ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims','{"sub":"9c000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}',true);
select public.tender_reader_set_mode('shadow');
select set_config('request.jwt.claims','{"sub":"9c000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.tender_proposals_apply('9c600001-0000-0000-0000-000000000001',
  jsonb_build_array(jsonb_build_object('id',(select id from public.boq_line_proposals where fields->>'sign_type' = 'Totem'),'action','accept')))$$,
  'P0001', null, 'In shadow mode nothing is applied: review only');
select set_config('request.jwt.claims','{"sub":"9c000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}',true);
select public.tender_reader_set_mode('live');
select set_config('request.jwt.claims','{"sub":"9c000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.tender_proposals_apply('9c600001-0000-0000-0000-000000000001', jsonb_build_array(
    jsonb_build_object('id',(select id from public.boq_line_proposals where fields->>'sign_type' = 'Gate sign'),'action','reject'),
    jsonb_build_object('id',(select id from public.boq_line_proposals where fields->>'sign_type' = 'Totem'),'action','accept','patch','{"quantity":0}'::jsonb)))$$,
  '23514', null, 'An accepted line with no quantity above zero is refused');
select is((select status from public.boq_line_proposals where fields->>'sign_type' = 'Gate sign'), 'pending', '... and the rejection in the same call was rolled back with it');

select is(public.tender_proposals_apply('9c600001-0000-0000-0000-000000000001', jsonb_build_array(
    jsonb_build_object('id',(select id from public.boq_line_proposals where fields->>'sign_type' = 'P1 Pylon' and origin = 'sheet' and 'duplicate' <> all (flags)),'action','accept','patch','{"quantity":5}'::jsonb),
    jsonb_build_object('id',(select id from public.boq_line_proposals where fields->>'sign_type' = 'Totem'),'action','accept'),
    jsonb_build_object('id',(select id from public.boq_line_proposals where kind = 'update_line'),'action','accept'),
    jsonb_build_object('id',(select id from public.boq_line_proposals where fields->>'sign_type' = 'Gate sign'),'action','reject')))::text,
  '{"stale": 0, "rejected": 1, "new_lines": 2, "updated_lines": 1}', 'Two new lines, one updated line, one rejection');
select is((select string_agg(sign_type || ':' || quantity::text, ',' order by line_number) from public.boq_lines where revision_id = '9c500001-0000-0000-0000-000000000001'),
  'Wall A1:2.000,P1 Pylon:5.000,Totem:2.000', 'The lines are in the BOQ, the edited quantity wins');
select is((select has_screen::text || '|' || coalesce(drawing_ref, '') || '|' || drawing_missing::text from public.boq_lines where sign_type = 'Totem' and revision_id = '9c500001-0000-0000-0000-000000000001'),
  'true|A 101|false', 'The facts the import does not carry were set through pricing_boq_line_update (a found drawing is not missing)');
select is((select has_screen::text from public.boq_lines where id = '9c700001-0000-0000-0000-000000000001'), 'true', 'The existing line got its screen');
select is((select string_agg(status, ',' order by fields->>'sign_type') from public.boq_line_proposals where status <> 'pending'), 'rejected,edited,accepted,accepted',
  'Each proposal says how it was decided (edited when the pricer changed it)');
select is((select applied_values->>'quantity' from public.boq_line_proposals where status = 'edited'), '5', 'The edited values are kept next to the proposal (what accuracy is measured against)');
select throws_ok($$select public.tender_proposals_apply('9c600001-0000-0000-0000-000000000001', jsonb_build_array(
    jsonb_build_object('id',(select id from public.boq_line_proposals where status = 'rejected'),'action','accept')))$$,
  '23514', null, 'A decided proposal cannot be decided again');
reset role;
update public.pricing_files set state = 'received' where id = '9c600001-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"9c000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.tender_proposals_apply('9c600001-0000-0000-0000-000000000001', jsonb_build_array(
    jsonb_build_object('id',(select id from public.boq_line_proposals where fields->>'sign_type' = 'Pylon'),'action','accept','patch','{"quantity":3}'::jsonb)))$$,
  'P0001', null, 'Outside package review the existing RPC refuses, and the proposal stays pending');
reset role;
update public.pricing_files set state = 'package_review' where id = '9c600001-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"9c000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
select is((select status from public.boq_line_proposals where fields->>'sign_type' = 'Pylon'), 'pending', 'It is still pending');


-- ---- Measurement -----------------------------------------------------------------------------------------
select is((select changed::text || '|' || kept::text from public.tender_read_scoreboard() where field = 'quantity'), '1|1', 'The scoreboard counts the changed quantity and the kept one');
select is((public.tender_read_shadow_report('9c600001-0000-0000-0000-000000000001')->>'final_lines'), '3', 'The shadow report counts the final BOQ lines');
select throws_ok($$select * from public.tender_read_scoreboard() where public.tender_reader_set_mode('off') is not null$$, '42501', null, 'The switch is the GM''s (a pricer cannot slip it in)');

-- ---- The cap -----------------------------------------------------------------------------------------------
select set_config('request.jwt.claims','{"sub":"9c000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}',true);
insert into tr_ref select 'cap', public.tender_read_start('9c600002-0000-0000-0000-000000000001',
  jsonb_build_array(jsonb_build_object('document_id','9c900005-0000-0000-0000-000000000001','name','Long spec.pdf','kind','specification','status','truncated')),
  (select jsonb_agg(jsonb_build_object('seq', n, 'document_id','9c900005-0000-0000-0000-000000000001','locator','p' || n,'text','[p' || n || '] text')) from generate_series(1,61) n),
  'tr-v1')->>'run_id';
select is((select count(*) filter (where status = 'pending')::text || '|' || count(*) filter (where status = 'skipped')::text
             from public.tender_read_chunks where run_id = (select v::uuid from tr_ref where k = 'cap')), '60|1', 'At most 60 chunks go to the model; the rest is kept, named, as skipped');
select is(public.tender_read_continue((select v::uuid from tr_ref where k = 'cap')), 1, 'Continue makes the skipped chunk pending (a second pass)');

-- ---- Nothing financial -------------------------------------------------------------------------------------
reset role;
select is((select count(*)::int from public.audit_log where action = 'tender_read.apply'), 1, 'The apply is in the audit log');
select is((select count(*)::int from information_schema.columns where table_schema = 'public'
            and table_name in ('tender_reader_settings','tender_read_runs','tender_read_chunks','boq_line_proposals')
            and column_name ~* '(price|cost|margin|amount|rate|total)'), 0, 'No column of the reader''s tables can hold money');
select is(public.tender_read_chunk_access('9c000000-0000-0000-0000-000000000002', (select id from public.tender_read_chunks where seq = 1 limit 1))
      and not public.tender_read_chunk_access('9c000000-0000-0000-0000-000000000001', (select id from public.tender_read_chunks where seq = 1 limit 1)), true,
  'The orchestrator may run a chunk only for the pricer who started it');
select * from finish();
rollback;
