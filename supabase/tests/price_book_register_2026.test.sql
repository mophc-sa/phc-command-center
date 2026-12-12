-- Price memory stage 1 part 3: the 2026 register is in, the nine excluded
-- projects are not, and nobody outside the pricing loop can read it.
-- Test user UUIDs use the 7f prefix. Every session carries aal2.
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', ('7f000000-0000-0000-0000-00000000000' || n)::uuid,
       'authenticated','authenticated','pb-user' || n || '+test@phc-sa.com', now(),
       '{"provider":"email","providers":["email"]}','{}', now(), now()
  from generate_series(1,3) n;
update public.profiles set status = 'active' where id::text like '7f000000-%';
insert into public.user_roles (user_id, role) values
  ('7f000000-0000-0000-0000-000000000001','finance_manager'),  -- a pricer: reads the book
  ('7f000000-0000-0000-0000-000000000002','salesperson');      -- the pipeline: does not
-- The supplier role is only granted from a supplier account, so the guard is
-- stepped past the way the portal tests do it.
set local session_replication_role = replica;
insert into public.user_roles (user_id, role) values
  ('7f000000-0000-0000-0000-000000000003','supplier');         -- must never read it
set local session_replication_role = origin;

-- ---- The register arrived whole -------------------------------------------
select is((select count(*)::int from public.price_book_tenders where year = 2026), 100,
  '100 tender codes: the register''s 102 rows, less the 4 excluded, plus the 2 that reuse a serial under another owner prefix');

select is((select count(*)::int from public.price_book_submissions), 120,
  '120 (tender x contractor) rows — 20 projects were quoted to more than one main contractor');

select is((select count(*)::int from public.price_book_submissions where tender_code = 'FA26088'), 5,
  'FA26088 kept all five of its contractors: one scope, five quotes, and later five pricing files');

select is((select contractor from public.price_book_submissions where tender_code = 'FA26034' and variant_index = 0), 'First Group',
  'variant 0 is the register''s own row, not an arbitrary one of the five');

-- The serial is not the key. This is the trap the folder names set.
select is((select count(*)::int from public.price_book_tenders where year = 2026 and serial = 26033), 2,
  'FA26033 and OM26033 both exist: the serial is not unique, the full code is the key');

select is((select owner_prefix from public.price_book_tenders where code = 'OM26070-AB'), 'OM',
  'A code with an owner suffix still parses to its own prefix');

select is((select register_remark from public.price_book_tenders where code = 'OM26070-AB'),
  'المشروع واصلني من ماري خالص من روبي بتاريخ الارسال لاحمد كلاس',
  'The register''s own Arabic remark survives the import verbatim');

-- "NONE" is not a date. Row 7 wrote it in four cells.
select is((select to_robbie from public.price_book_submissions where tender_code = 'OM26007'), null,
  'A cell that says NONE becomes NULL, not a guess');

select is((select back_to_marie from public.price_book_submissions where tender_code = 'FA26032'), '2026-03-11'::date,
  'A row whose chain skips the middle keeps the dates it does have');

-- ---- The nine excluded projects --------------------------------------------
select is((select count(*)::int from public.price_book_tenders
            where code in ('OM26020','AH26025','OM26075-FA','AH26085')), 0,
  'The four excluded 2026 projects are absent — not flagged, absent');

select is((select count(*)::int from public.price_book_excluded), 9,
  'All nine excluded projects are on the record, including the five outside 2026 and the one with no code');

select throws_like($$ insert into public.price_book_tenders (code, owner_prefix, serial, year)
                      values ('OM26020','OM',26020,2026) $$,
  '%excluded from the price book%',
  'A later ingest cannot quietly bring an excluded project back');

-- ---- Who can read it ------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"7f000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}',true);
select is((select count(*)::int from public.price_book_tenders), 0,
  'A supplier sees nothing: the register names every competitor we quoted');

reset role;
select * from finish();
rollback;
