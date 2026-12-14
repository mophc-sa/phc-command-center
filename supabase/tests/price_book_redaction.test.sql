-- What may leave for the AI provider: words of >= 8 tenders, numbers and sizes.
-- A project or client name (one tender) never does; nothing before the load.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

delete from public.price_book_lines;
refresh materialized view public.price_book_vocabulary;
select is((public.price_book_redact(array['Acrylic wall sign 300x200mm']))[1], '… 300x200mm',
  'Before the archive is loaded only numbers and sizes pass (fails closed)');

insert into public.price_book_lines (tender_code, item_key, description, family, mount, illuminated, uom_class, supplier, origin)
select 'TR2600' || n, 'k' || n, 'Acrylic wall-mounted sign, Kingdom Tower', 'identification', 'wall', false, 'each', 'COSUN', 't'
  from generate_series(1,1) n
union all
select 'TR2610' || n, 'k' || n, 'Acrylic wall-mounted sign, aluminium', 'identification', 'wall', false, 'each', 'COSUN', 't'
  from generate_series(1,8) n;
refresh materialized view public.price_book_vocabulary;

select is((public.price_book_redact(array['Acrylic wall-mounted sign for Kingdom Tower, 300 x 200 mm']))[1],
  'Acrylic wall-mounted sign … 300 x 200 mm', 'Signage words and sizes pass; the name of one tender does not');
select is((public.price_book_redact(array['acrylic/aluminium Kingdom-Tower']))[1], 'acrylic/aluminium …',
  'A compound passes only when every part does');
select is(public.price_book_redact(array[null, 'sign']), array[null, 'sign']::text[], 'NULLs stay NULL, order is kept');
select is((public.price_book_redact(array['لوحة برج المملكة']))[1], '…', 'Words the archive never repeats (Arabic here) are removed');

select ok(not has_function_privilege('authenticated', 'public.price_book_redact(text[])', 'execute'),
  'Only the service role calls it (the AI loader)');
select ok(not has_table_privilege('authenticated', 'public.price_book_vocabulary', 'select'), 'Nobody else reads the word list');

select * from finish();
rollback;
