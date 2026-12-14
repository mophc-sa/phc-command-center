-- RFQ pricer step 1: price-book lines, dated FX, exclusions, and who can read them.
-- Test user UUIDs use the 7e prefix. Every session carries aal2.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', ('7e000000-0000-0000-0000-00000000000' || n)::uuid,
       'authenticated','authenticated','pbl-user' || n || '+test@phc-sa.com', now(),
       '{"provider":"email","providers":["email"]}','{}', now(), now()
  from generate_series(1,3) n;
update public.profiles set status = 'active' where id::text like '7e000000-%';
insert into public.user_roles (user_id, role) values
  ('7e000000-0000-0000-0000-000000000001','finance_manager'),
  ('7e000000-0000-0000-0000-000000000002','salesperson');
set local session_replication_role = replica;
insert into public.user_roles (user_id, role) values ('7e000000-0000-0000-0000-000000000003','supplier');
set local session_replication_role = origin;

-- ---- FX ----------------------------------------------------------------------
select is(public.price_book_fx('USD','SAR','2026-06-01'), 3.75::numeric, 'USD converts to SAR at the 3.75 peg');
select is(public.price_book_fx('SAR','SAR','2026-06-01'), 1::numeric, 'SAR to SAR is 1');
select is(public.price_book_fx('CNY','SAR','2026-06-01'), null::numeric, 'No decision for a currency means NULL, never a guess');
select throws_like($$ update public.price_book_fx_rates set rate = 3.8 $$, '%append-only%',
  'A rate is never edited in place');
insert into public.price_book_fx_rates values ('USD','SAR','2030-01-01',3.8,'2029-12-01','test');
select is(public.price_book_fx('USD','SAR','2030-06-01'), 3.8::numeric, 'A new dated row takes effect from its date');
select is(public.price_book_fx('USD','SAR','2029-06-01'), 3.75::numeric, 'and leaves earlier dates on the old rate');

-- ---- Lines -------------------------------------------------------------------
insert into public.price_book_lines (id, tender_code, item_key, description, family, mount, illuminated,
  size_a_m, size_b_m, uom_class, supplier, quote_year, origin)
values ('7e100000-0000-0000-0000-000000000001','FA26034','room id|0.3x0.2','Room ID','identification','wall',false,
  0.3, 0.2, 'each', 'COSUN', 2026, 'test');
insert into public.price_book_line_prices (line_id, contractor, source_path, rate_usd, rate_sar)
values ('7e100000-0000-0000-0000-000000000001','ACC','x.xlsx',15,350),
       ('7e100000-0000-0000-0000-000000000001','ALSAAD','x.xlsx',16,360);

select is((select face_area_m2 from public.price_book_lines where tender_code = 'FA26034'), 0.06::numeric,
  'Face area is derived from the two sides');

select throws_like($$ insert into public.price_book_lines (tender_code, item_key, description, family, mount, illuminated,
  uom_class, supplier, origin) values ('OM26075-FA','k','d','other','other',false,'other','COSUN','test') $$,
  '%excluded from the price book%', 'An excluded project cannot enter the book');

select throws_like($$ insert into public.price_book_lines (tender_code, item_key, description, family, mount, illuminated,
  uom_class, supplier, origin) values ('AH26085-B','k','d','other','other',false,'other','COSUN','test') $$,
  '%excluded from the price book%', 'nor a contractor suffix of one');

select throws_ok($$ insert into public.price_book_lines (tender_code, item_key, description, family, mount, illuminated,
  size_a_m, uom_class, supplier, origin) values ('FA26001','k','d','other','other',false,0.5,'other','COSUN','test') $$,
  '23514', null, 'A single side is not a size');

-- ---- Who can read it ---------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"7e000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}',true);
select is((select count(*)::int from public.price_book_line_prices), 2, 'A pricer reads the prices');

select set_config('request.jwt.claims','{"sub":"7e000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}',true);
select is((select count(*)::int from public.price_book_lines) + (select count(*)::int from public.price_book_line_prices), 0,
  'A supplier sees nothing of the book');

reset role;
select * from finish();
rollback;
