-- RFQ pricer step 3 guard (Mo, 2026-12-14: "strip names first"). Archive
-- descriptions and the BOQ's own text go to the AI provider; a project,
-- building or client name must not.
--
-- An allow-list, not a name detector: a word is sent only if it appears in the
-- descriptions of at least 8 different tenders. Signage words (acrylic, wall,
-- illuminated, directional) recur across tenders; a project's or client's name
-- belongs to one, or to the few files of one project. Numbers and sizes pass
-- (they start with a digit), and so do units. Anything else becomes "…".
-- It fails closed: before the archive is loaded the list is empty and only
-- numbers pass.

CREATE MATERIALIZED VIEW IF NOT EXISTS public.price_book_vocabulary AS
  SELECT w.word
    FROM public.price_book_lines l
    CROSS JOIN LATERAL regexp_split_to_table(lower(l.description), '[^[:alnum:]]+') AS w(word)
   WHERE length(w.word) > 1
   GROUP BY w.word
  HAVING count(DISTINCT l.tender_code) >= 8
WITH DATA;
CREATE UNIQUE INDEX IF NOT EXISTS price_book_vocabulary_word_idx ON public.price_book_vocabulary (word);
REVOKE ALL ON public.price_book_vocabulary FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.price_book_vocabulary TO service_role;
COMMENT ON MATERIALIZED VIEW public.price_book_vocabulary IS
  'Words in the descriptions of >= 8 tenders: what may be sent to an AI provider. Refreshed by the archive load.';

-- One call per chunk: every free-text field the rfq_pricer loader sends.
CREATE OR REPLACE FUNCTION public.price_book_redact(_texts text[])
RETURNS text[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(array_agg(r.out ORDER BY t.i), '{}')
    FROM unnest(_texts) WITH ORDINALITY AS t(txt, i)
    CROSS JOIN LATERAL (
      SELECT CASE WHEN t.txt IS NULL THEN NULL ELSE
        -- collapse runs of removed words into one marker
        btrim(regexp_replace(coalesce(string_agg(
          -- A token passes when each of its parts does: a number or size, a single
          -- character, or an allowed word ("acrylic/aluminium" passes, "Riyadh-Mall" not).
          CASE WHEN NOT EXISTS (
                 SELECT 1 FROM regexp_split_to_table(lower(tok.tok), '[^[:alnum:]]+') AS p(part)
                  WHERE p.part <> '' AND p.part !~ '^[0-9]' AND length(p.part) > 1
                    AND p.part !~ '^(mm|cm|m2|sqm|lm|nos?|pcs|kg|led)$'
                    AND NOT EXISTS (SELECT 1 FROM public.price_book_vocabulary v WHERE v.word = p.part))
               THEN tok.tok ELSE '…' END, ' ' ORDER BY tok.n), ''), '…( …)+', '…', 'g'))
      END AS out
        FROM regexp_split_to_table(coalesce(t.txt, ''), '\s+') WITH ORDINALITY AS tok(tok, n)
       WHERE tok.tok <> ''
    ) r;
$$;
REVOKE ALL ON FUNCTION public.price_book_redact(text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.price_book_redact(text[]) TO service_role;
