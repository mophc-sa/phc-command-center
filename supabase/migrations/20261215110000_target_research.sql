-- =============================================================================
-- Target research, part 1: Discovery shows one score, the Daily 10 priority
-- (design docs/superpowers/specs/2026-12-15-target-research-design.md, R5).
-- The old leads.lead_score stays in the table; the page stops showing it, so a
-- rep never sees two different numbers for one account.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.lead_priorities(_ids uuid[])
RETURNS TABLE (lead_id uuid, score integer, parts jsonb, confidence text, eligible boolean, hold_reason text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public, pg_temp
AS $$
  -- target_priority() refuses callers who are not sales contributors.
  SELECT i, p.score, p.parts, p.confidence, p.eligible, p.hold_reason
    FROM unnest(_ids[1:500]) AS i
    CROSS JOIN LATERAL public.target_priority(i) AS p;
$$;
COMMENT ON FUNCTION public.lead_priorities(uuid[]) IS
  'Daily 10 priority for up to 500 leads at once (Discovery). Same numbers as target_priority().';
REVOKE ALL ON FUNCTION public.lead_priorities(uuid[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.lead_priorities(uuid[]) TO authenticated;

-- =============================================================================
-- Target research, part 2: the searcher's tables, spend ledger and ingest.
-- Design v2 (Fable 5.2 review folded in). Flow:
--   research-collect mode=fetch   → research_items (no AI)
--   research-collect mode=classify → research_claim → ai-orchestrator → research_ingest
-- Every write is a SECURITY DEFINER function for service_role, except
-- research_accept, which a person calls from Discovery.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

-- ---- 1. Settings (one row) --------------------------------------------------
CREATE TABLE public.research_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  active boolean NOT NULL DEFAULT false,           -- Mo switches it on after approving the seed list
  monthly_cap_usd numeric NOT NULL DEFAULT 150 CHECK (monthly_cap_usd BETWEEN 0 AND 1000),
  daily_lead_cap integer NOT NULL DEFAULT 5 CHECK (daily_lead_cap BETWEEN 0 AND 50),
  review_backlog_max integer NOT NULL DEFAULT 25 CHECK (review_backlog_max BETWEEN 0 AND 500),
  fetch_cap integer NOT NULL DEFAULT 40 CHECK (fetch_cap BETWEEN 1 AND 200),
  ai_call_estimate_usd numeric NOT NULL DEFAULT 0.01 CHECK (ai_call_estimate_usd > 0),
  apify_run_max_usd numeric NOT NULL DEFAULT 0.5 CHECK (apify_run_max_usd > 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.research_settings (id) VALUES (true);

-- ---- 2. Queries -------------------------------------------------------------
CREATE TABLE public.research_queries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('news_rss', 'google_search')),
  query text NOT NULL CHECK (length(btrim(query)) BETWEEN 3 AND 300),
  lang text NOT NULL CHECK (lang IN ('ar', 'en')),
  rotation text NOT NULL DEFAULT 'daily' CHECK (rotation IN ('daily', 'weekly')),
  active boolean NOT NULL DEFAULT true,
  last_run_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kind, lang, query)
);

-- Seed list (design "Seed queries"). Research stays off until Mo reviews these
-- rows and sets research_settings.active; editing a row needs no deploy.
INSERT INTO public.research_queries (kind, query, lang, rotation) VALUES
  ('news_rss', '"ترسية عقد" فندق الرياض', 'ar', 'daily'),
  ('news_rss', '"ترسية عقد" فندق جدة', 'ar', 'daily'),
  ('news_rss', '"ترسية عقد" مستشفى', 'ar', 'daily'),
  ('news_rss', '"توقيع عقد" تنفيذ برج', 'ar', 'daily'),
  ('news_rss', '"ترسية" مشروع مول', 'ar', 'daily'),
  ('news_rss', '"بدء أعمال التشطيبات"', 'ar', 'daily'),
  ('news_rss', '"توقيع اتفاقية إدارة فندق"', 'ar', 'daily'),
  ('news_rss', '"main contract" awarded Riyadh hotel', 'en', 'daily'),
  ('news_rss', '"contract awarded" Saudi mall', 'en', 'daily'),
  ('news_rss', '"fit-out contract" Saudi Arabia', 'en', 'daily'),
  ('news_rss', '"main contractor" Saudi tower', 'en', 'daily'),
  ('news_rss', '"hotel management agreement" Saudi', 'en', 'daily'),
  ('google_search', 'site:constructionweekonline.com Saudi "contract" awarded', 'en', 'daily'),
  ('google_search', 'site:zawya.com Saudi "contract awarded"', 'en', 'daily'),
  ('google_search', 'site:hoteliermiddleeast.com Saudi hotel signing opening', 'en', 'daily'),
  ('google_search', 'site:saudiprojects.net awarded', 'en', 'daily'),
  ('google_search', 'site:arabnews.com "contract" awarded project Riyadh OR Jeddah', 'en', 'daily'),
  ('google_search', 'site:saudigazette.com.sa "contract" awarded project', 'en', 'daily'),
  ('google_search', 'site:meed.com Saudi "awards" contract', 'en', 'daily'),
  ('google_search', 'site:argaam.com "ترسية عقد" مشروع', 'ar', 'daily'),
  ('google_search', 'site:mubasher.info "ترسية" مشروع', 'ar', 'daily'),
  ('google_search', 'site:maaal.com "ترسية عقد"', 'ar', 'daily'),
  ('google_search', 'site:aleqt.com "ترسية عقد" مشروع', 'ar', 'daily'),
  ('google_search', 'site:spa.gov.sa "توقيع عقد" مشروع', 'ar', 'daily')
ON CONFLICT DO NOTHING;
-- Owners, each paired with a contract term (a bare "NEOM" returns sport and PR). Weekly.
INSERT INTO public.research_queries (kind, query, lang, rotation)
SELECT 'news_rss', '"' || o || '" contract awarded', 'en', 'weekly'
  FROM unnest(ARRAY['ROSHN', 'Diriyah Company', 'Qiddiya', 'Red Sea Global', 'NEOM', 'KAFD', 'King Salman Park',
    'Expo 2030 Riyadh', 'Jeddah Central', 'Masar Makkah', 'Rua Al Madinah', 'Saudi Downtown Company', 'RCU AlUla',
    'New Murabba', 'SEVEN Saudi', 'Sports Boulevard', 'National Housing Company', 'Matarat', 'Royal Commission for Riyadh City']) o
ON CONFLICT DO NOTHING;
-- Our own clients (a won deal): "worked with us before" becomes a search. Weekly; names stay in the database.
INSERT INTO public.research_queries (kind, query, lang, rotation)
SELECT DISTINCT 'news_rss', '"' || left(btrim(c.name), 120) || '" awarded', 'en', 'weekly'
  FROM public.companies c JOIN public.opportunities o ON c.id IN (o.company_id, o.main_contractor_id)
 WHERE o.won_at IS NOT NULL AND length(btrim(c.name)) >= 4 AND btrim(c.name) !~ '"'
 LIMIT 30
ON CONFLICT DO NOTHING;

-- ---- 3. Spend ledger --------------------------------------------------------
CREATE TABLE public.research_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  month date NOT NULL DEFAULT date_trunc('month', now() AT TIME ZONE 'UTC')::date,
  provider text NOT NULL CHECK (provider IN ('ai', 'apify')),
  reserved_usd numeric NOT NULL CHECK (reserved_usd >= 0),
  cost_usd numeric CHECK (cost_usd >= 0),
  status text NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved', 'settled', 'failed')),
  items integer,
  query_id uuid REFERENCES public.research_queries(id) ON DELETE SET NULL,
  external_run_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  settled_at timestamptz
);
CREATE INDEX research_runs_month_idx ON public.research_runs (month);

-- ---- 4. Items ---------------------------------------------------------------
CREATE TABLE public.research_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  url text NOT NULL UNIQUE CHECK (url ~ '^https?://' AND length(url) <= 2000),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 500),
  -- One story syndicated by ten publishers is one item.
  title_hash text NOT NULL UNIQUE,
  publisher_host text CHECK (length(publisher_host) <= 200),
  published_at timestamptz,
  query_id uuid REFERENCES public.research_queries(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'claimed', 'irrelevant', 'merged', 'lead', 'failed')),
  reason_code text,
  lead_id uuid REFERENCES public.leads(id),
  attempts integer NOT NULL DEFAULT 0,
  retry_after timestamptz,
  claimed_at timestamptz,
  fetched_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX research_items_queue_idx ON public.research_items (published_at DESC NULLS LAST) WHERE status IN ('new', 'claimed');

-- Readable by managers (source quality, spend); never writable from the browser.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['research_settings', 'research_queries', 'research_runs', 'research_items'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', t);
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format($p$CREATE POLICY research_manager_read ON public.%I FOR SELECT TO authenticated
      USING (public.has_app_access(auth.uid()) AND public.is_pipeline_operator(auth.uid()))$p$, t);
    -- The session boundary every public table carries (supplier_isolation_sweep).
    EXECUTE format($p$CREATE POLICY audit_session_boundary ON public.%I AS RESTRICTIVE FOR ALL TO authenticated
      USING ((SELECT public.has_app_access(auth.uid()))) WITH CHECK ((SELECT public.has_app_access(auth.uid())))$p$, t);
  END LOOP;
END $$;

-- ---- 5. Approvals: the two sources, and research's own AI quota ------------
-- Approved for agent use: Mo's db push of this migration is the approval (DECISIONS R1–R6).
INSERT INTO public.source_registry (vault_path, source_type, approved_for_agent_use, last_reviewed_at, freshness_status)
SELECT v, v, true, now(), 'fresh' FROM unnest(ARRAY['research:news', 'research:google']) v
 WHERE NOT EXISTS (SELECT 1 FROM public.source_registry s WHERE s.vault_path = v);
-- Its own daily bucket, so research can never starve info@ triage ('mailbox').
INSERT INTO public.ai_usage_limits VALUES ('research', 200, 200) ON CONFLICT (kind) DO NOTHING;

-- ---- 6. Shared helpers ------------------------------------------------------
-- Project name only, Arabic folded. For "possible duplicate", never a merge.
CREATE OR REPLACE FUNCTION public.normalize_project_key(_name text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp AS $$
  -- \m/\M only see ASCII words in this database's locale, so Arabic filler is matched between spaces.
  SELECT nullif(btrim(regexp_replace(regexp_replace(regexp_replace(
    ' ' || translate(regexp_replace(lower(coalesce(_name, '')), '[ـً-ْٰ]', '', 'g'), 'أإآٱةى', 'ااااهي') || ' ',
    '\m(project|projects|phase|package|pkg|contract|works|development|tender|the|of|for|at|in)\M|[[:punct:]]', ' ', 'g'),
    '\s(ال)?(مشروع|مشاريع|مرحله)(?=\s)', ' ', 'g'),
    '\s+', ' ', 'g')), '');
$$;
-- Used only inside the service-side research functions; no client needs it.
REVOKE ALL ON FUNCTION public.normalize_project_key(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.normalize_project_key(text) TO service_role;
COMMENT ON FUNCTION public.normalize_project_key(text) IS
  'Project name only, Arabic letters folded (أإآ→ا, ة→ه, ى→ي), filler words dropped. Finds possible duplicates; never merges.';

-- The Daily 10 owner rule (promoted from the import's pg_temp.td_pick_owner, same logic).
-- shortcut: scripts/targets/upsert.sql keeps its pg_temp copy; switch it to this once 20261215110000 is on production.
CREATE OR REPLACE FUNCTION public.target_pick_owner(_company uuid, _contractor_text text)
RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE _o uuid;
        _owners uuid[] := (SELECT array_agg(owner_id ORDER BY owner_id) FROM public.target_daily_owners WHERE active);
BEGIN
  IF _company IS NOT NULL THEN
    SELECT account_owner_id INTO _o FROM public.companies WHERE id = _company AND account_owner_id = ANY(_owners);
    IF _o IS NULL THEN
      SELECT owner_id INTO _o FROM public.opportunities
       WHERE (company_id = _company OR main_contractor_id = _company) AND owner_id = ANY(_owners)
       ORDER BY updated_at DESC LIMIT 1;
    END IF;
    IF _o IS NULL THEN
      SELECT owner_id INTO _o FROM public.leads
       WHERE company_id = _company AND owner_id = ANY(_owners) AND archived_at IS NULL LIMIT 1;
    END IF;
  ELSIF nullif(btrim(_contractor_text), '') IS NOT NULL THEN
    SELECT owner_id INTO _o FROM public.leads
     WHERE lower(btrim(main_contractor_guess)) = lower(btrim(_contractor_text)) AND owner_id = ANY(_owners)
       AND archived_at IS NULL LIMIT 1;
  END IF;
  IF _o IS NULL THEN
    SELECT u INTO _o FROM unnest(_owners) u
     ORDER BY (SELECT count(*) FROM public.leads l
                WHERE l.owner_id = u AND l.archived_at IS NULL
                  AND l.lead_stage::text NOT IN ('converted', 'rejected')), u
     LIMIT 1;
  END IF;
  RETURN _o;
END $$;
REVOKE ALL ON FUNCTION public.target_pick_owner(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.target_pick_owner(uuid, text) TO service_role;

-- ---- 7. Spend: reserve before, settle after ---------------------------------
CREATE OR REPLACE FUNCTION public.research_spend_month()
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  -- A reservation counts until settled; a failed run keeps its whole reservation.
  SELECT coalesce(sum(CASE WHEN status = 'settled' THEN cost_usd ELSE reserved_usd END), 0)
    FROM public.research_runs
   WHERE month = date_trunc('month', now() AT TIME ZONE 'UTC')::date;
$$;

-- Returns the run id, or NULL when the money is not there (or research is off).
CREATE OR REPLACE FUNCTION public.research_reserve(_provider text, _usd numeric, _query uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE _s public.research_settings; _id uuid;
BEGIN
  SELECT * INTO _s FROM public.research_settings WHERE id;
  IF NOT _s.active OR _usd IS NULL OR _usd <= 0 THEN RETURN NULL; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('research_spend:' || date_trunc('month', now() AT TIME ZONE 'UTC')::date, 0));
  -- Below $1 left, stop: a run must never be the one that crosses the cap.
  IF _s.monthly_cap_usd - public.research_spend_month() - _usd < 1 THEN RETURN NULL; END IF;
  INSERT INTO public.research_runs (provider, reserved_usd, query_id) VALUES (_provider, _usd, _query)
  RETURNING id INTO _id;
  RETURN _id;
END $$;

CREATE OR REPLACE FUNCTION public.research_settle(_run uuid, _cost numeric, _ok boolean, _items integer DEFAULT NULL, _external text DEFAULT NULL)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  UPDATE public.research_runs
     SET status = CASE WHEN _ok THEN 'settled' ELSE 'failed' END,
         -- A settled run books what it cost, capped at what it reserved; a failed one books the reservation.
         cost_usd = CASE WHEN _ok THEN least(greatest(coalesce(_cost, reserved_usd), 0), reserved_usd) ELSE reserved_usd END,
         items = _items, external_run_id = left(_external, 100), settled_at = now()
   WHERE id = _run AND status = 'reserved';
$$;

-- A 4xx refusal before any work: nothing was spent.
CREATE OR REPLACE FUNCTION public.research_release(_run uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  UPDATE public.research_runs SET status = 'settled', cost_usd = 0, items = 0, settled_at = now()
   WHERE id = _run AND status = 'reserved';
$$;

-- ---- 8. Fetch side: store new items -----------------------------------------
-- _items: [{url, title, publisher_host, published_at}]. Returns how many were new.
CREATE OR REPLACE FUNCTION public.research_store_items(_query uuid, _items jsonb)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE _n integer;
BEGIN
  WITH src AS (
    SELECT left(btrim(e->>'url'), 2000) AS url, left(btrim(e->>'title'), 500) AS title,
           left(lower(btrim(e->>'publisher_host')), 200) AS host,
           CASE WHEN e->>'published_at' ~ '^\d{4}-\d{2}-\d{2}' THEN (e->>'published_at')::timestamptz END AS pub
      FROM jsonb_array_elements(coalesce(_items, '[]'::jsonb)) e
     WHERE e->>'url' ~ '^https?://' AND length(btrim(coalesce(e->>'title', ''))) > 0
     LIMIT 200
  ), ins AS (
    INSERT INTO public.research_items (url, title, title_hash, publisher_host, published_at, query_id)
    SELECT DISTINCT ON (md5(coalesce(public.normalize_project_key(title), lower(title))))
           url, title, md5(coalesce(public.normalize_project_key(title), lower(title))), host, pub, _query
      FROM src
    ON CONFLICT DO NOTHING
    RETURNING 1
  )
  SELECT count(*) INTO _n FROM ins;
  UPDATE public.research_queries SET last_run_at = now() WHERE id = _query;
  RETURN _n;
END $$;

-- Queries due tonight: daily ones not run in 20 hours, weekly ones not in 6.5 days;
-- never-run first, at most fetch_cap. Nothing when research is off.
CREATE OR REPLACE FUNCTION public.research_due_queries()
RETURNS TABLE (id uuid, kind text, query text, lang text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT q.id, q.kind, q.query, q.lang
    FROM public.research_queries q, public.research_settings s
   WHERE s.id AND s.active AND q.active
     AND (q.last_run_at IS NULL
          OR q.last_run_at < now() - CASE q.rotation WHEN 'weekly' THEN interval '156 hours' ELSE interval '20 hours' END)
   ORDER BY q.last_run_at NULLS FIRST, q.id
   LIMIT (SELECT fetch_cap FROM public.research_settings WHERE id);
$$;
REVOKE ALL ON FUNCTION public.research_due_queries() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.research_due_queries() TO service_role;

-- The two per-call amounts the collector reserves before spending.
CREATE OR REPLACE FUNCTION public.research_limits()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT jsonb_build_object('apify_run_max_usd', apify_run_max_usd, 'ai_call_estimate_usd', ai_call_estimate_usd)
    FROM public.research_settings WHERE id;
$$;
REVOKE ALL ON FUNCTION public.research_limits() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.research_limits() TO service_role;

-- ---- 9. Classify side: claim, fail, ingest ----------------------------------
-- Why classify is stopped today, or NULL when it may run.
CREATE OR REPLACE FUNCTION public.research_gate()
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE _s public.research_settings;
BEGIN
  SELECT * INTO _s FROM public.research_settings WHERE id;
  IF NOT _s.active THEN RETURN 'off'; END IF;
  IF _s.monthly_cap_usd - public.research_spend_month() < 1 THEN RETURN 'cap'; END IF;
  IF (SELECT count(*) FROM public.leads
       WHERE source LIKE 'research:%' AND created_at >= date_trunc('day', now() AT TIME ZONE 'Asia/Riyadh') AT TIME ZONE 'Asia/Riyadh')
     >= _s.daily_lead_cap THEN RETURN 'daily_leads'; END IF;
  IF (SELECT count(*) FROM public.leads
       WHERE source LIKE 'research:%' AND lead_stage = 'detected' AND archived_at IS NULL)
     > _s.review_backlog_max THEN RETURN 'backlog'; END IF;
  RETURN NULL;
END $$;

-- Newest first; overlapping runs never take the same item. A claim older than
-- 10 minutes (a run that died) is free again.
CREATE OR REPLACE FUNCTION public.research_claim(_limit integer)
RETURNS SETOF public.research_items LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF public.research_gate() IS NOT NULL THEN RETURN; END IF;
  RETURN QUERY
  UPDATE public.research_items i SET status = 'claimed', claimed_at = now()
   WHERE i.id IN (
     SELECT id FROM public.research_items
      WHERE (status = 'new' OR (status = 'claimed' AND claimed_at < now() - interval '10 minutes'))
        AND (retry_after IS NULL OR retry_after <= now())
      ORDER BY published_at DESC NULLS LAST, fetched_at DESC
      LIMIT least(greatest(coalesce(_limit, 1), 1), 50)
      FOR UPDATE SKIP LOCKED)
  RETURNING i.*;
END $$;

-- Outage (provider down, 429, 5xx, timeout, not configured): no attempt spent,
-- the item waits. A bad item spends one; three and it is failed.
CREATE OR REPLACE FUNCTION public.research_item_failed(_item uuid, _outage boolean)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  UPDATE public.research_items
     SET attempts = attempts + CASE WHEN _outage THEN 0 ELSE 1 END,
         status = CASE WHEN NOT _outage AND attempts + 1 >= 3 THEN 'failed' ELSE 'new' END,
         retry_after = now() + CASE WHEN _outage THEN interval '30 minutes' ELSE interval '5 minutes' END,
         claimed_at = NULL
   WHERE id = _item AND status = 'claimed';
$$;

-- One classified item. _r is the target_research output; it is validated again
-- here because the model's words are untrusted. Returns what happened.
CREATE OR REPLACE FUNCTION public.research_ingest(_item uuid, _r jsonb)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions, pg_temp AS $$
DECLARE
  i public.research_items; _q public.research_queries;
  _name text := nullif(left(btrim(_r->>'project_name'), 160), '');
  _owner_co text := nullif(left(btrim(_r->>'owner_company'), 160), '');
  _contractor text := nullif(left(btrim(_r->>'contractor_company'), 160), '');
  _city text := nullif(left(btrim(_r->>'city'), 160), '');
  _reason text := _r->>'reason_code';
  _conf text := _r->>'confidence';
  _stage public.project_stage;
  _evidence jsonb; _lead uuid; _key text; _company uuid; _dups jsonb; _owner uuid; _touch date;
BEGIN
  SELECT * INTO i FROM public.research_items WHERE id = _item AND status = 'claimed' FOR UPDATE;
  IF NOT FOUND THEN RETURN 'not_claimed'; END IF;
  SELECT * INTO _q FROM public.research_queries WHERE id = i.query_id;

  IF _reason IS NULL OR _reason NOT IN ('ok', 'not_ksa', 'not_a_project', 'no_fitout_scope', 'completed', 'too_early', 'duplicate_story')
     OR _conf IS NULL OR _conf NOT IN ('high', 'medium', 'low')
     OR jsonb_typeof(_r->'relevant') IS DISTINCT FROM 'boolean' THEN
    PERFORM public.research_item_failed(_item, false);
    RETURN 'invalid';
  END IF;
  IF _r->>'stage' IS NOT NULL AND _r->>'stage' = ANY(enum_range(NULL::public.project_stage)::text[]) THEN
    _stage := (_r->>'stage')::public.project_stage;
  END IF;

  -- Too early is kept (it returns when signage timing comes); everything else not relevant is dropped.
  IF (NOT (_r->>'relevant')::boolean AND _reason <> 'too_early') OR _name IS NULL OR _reason <> ALL (ARRAY['ok', 'too_early']) THEN
    UPDATE public.research_items SET status = 'irrelevant', reason_code = _reason, claimed_at = NULL WHERE id = _item;
    RETURN 'irrelevant';
  END IF;

  _evidence := jsonb_build_object('title', i.title, 'url', i.url, 'publisher', i.publisher_host,
                                  'published_at', i.published_at, 'item_id', i.id);

  -- Same project and city as an open lead: the find becomes evidence on it.
  _key := public.normalize_lead_key(_name, _city);
  SELECT id INTO _lead FROM public.leads WHERE dedupe_key = _key AND archived_at IS NULL
   ORDER BY created_at LIMIT 1;
  IF _lead IS NOT NULL THEN
    UPDATE public.leads
       SET extra_data = jsonb_set(coalesce(extra_data, '{}'::jsonb), '{research,evidence}',
             coalesce(extra_data #> '{research,evidence}', '[]'::jsonb) || _evidence)
     WHERE id = _lead;
    UPDATE public.research_items SET status = 'merged', lead_id = _lead, reason_code = _reason, claimed_at = NULL WHERE id = _item;
    RETURN 'merged';
  END IF;

  -- The daily lead cap can be reached inside one run: the rest wait for tomorrow.
  IF public.research_gate() IS NOT NULL THEN
    UPDATE public.research_items SET status = 'new', claimed_at = NULL,
           retry_after = date_trunc('day', now() AT TIME ZONE 'Asia/Riyadh') AT TIME ZONE 'Asia/Riyadh' + interval '1 day'
     WHERE id = _item;
    RETURN 'held';
  END IF;

  -- A company is only suggested (contractor first: PHC sells to contractors).
  -- It carries the relationship score, so a person confirms it on Accept.
  SELECT id INTO _company FROM public.companies
   WHERE lower(btrim(name)) IN (lower(_contractor), lower(_owner_co))
   ORDER BY (lower(btrim(name)) = lower(_contractor)) DESC NULLS LAST LIMIT 1;

  SELECT coalesce(jsonb_agg(d ORDER BY d->>'similarity' DESC), '[]'::jsonb) INTO _dups FROM (
    SELECT jsonb_build_object('kind', 'lead', 'id', id, 'name', project_name,
             'similarity', round(similarity(public.normalize_project_key(project_name), public.normalize_project_key(_name))::numeric, 2)) d
      FROM public.leads
     WHERE archived_at IS NULL AND lead_stage::text NOT IN ('converted', 'rejected')
       AND similarity(public.normalize_project_key(project_name), public.normalize_project_key(_name)) >= 0.5
    UNION ALL
    SELECT jsonb_build_object('kind', 'opportunity', 'id', id, 'name', project_name,
             'similarity', round(similarity(public.normalize_project_key(project_name), public.normalize_project_key(_name))::numeric, 2))
      FROM public.opportunities
     WHERE won_at IS NULL AND lost_at IS NULL
       AND similarity(public.normalize_project_key(project_name), public.normalize_project_key(_name)) >= 0.5
    LIMIT 5) x;

  -- shortcut: one offset for every project type (award → signage ≈ 10 months); per-type offsets once accepted finds show the real gap.
  IF _reason = 'too_early' THEN
    _touch := (coalesce(i.published_at, now()) + interval '300 days')::date;
  END IF;

  _owner := public.target_pick_owner(_company, _contractor);
  INSERT INTO public.leads (source, source_url, project_name, location, main_contractor_guess, lead_stage,
                            project_stage_estimate, owner_id, next_touch_on, extra_data)
  VALUES (CASE WHEN _q.kind = 'google_search' THEN 'research:google' ELSE 'research:news' END,
          i.url, _name, _city, _contractor, 'detected', _stage, _owner, _touch,
          jsonb_build_object('research', jsonb_build_object(
            'evidence', jsonb_build_array(_evidence), 'owner_company', _owner_co,
            'suggested_company_id', _company, 'possible_duplicates', _dups,
            'confidence', _conf, 'reason_code', _reason)))
  RETURNING id INTO _lead;
  UPDATE public.research_items SET status = 'lead', lead_id = _lead, reason_code = _reason, claimed_at = NULL WHERE id = _item;
  RETURN 'lead';
END $$;

-- A research lead nobody reviewed in 30 days is archived, so the queue stays workable.
CREATE OR REPLACE FUNCTION public.research_archive_stale()
RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH a AS (
    UPDATE public.leads SET archived_at = now(), archive_reason = 'research: not reviewed in 30 days'
     WHERE source LIKE 'research:%' AND lead_stage = 'detected' AND archived_at IS NULL
       AND created_at < now() - interval '30 days'
    RETURNING 1)
  SELECT count(*)::integer FROM a;
$$;

DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['research_spend_month()', 'research_reserve(text,numeric,uuid)',
    'research_settle(uuid,numeric,boolean,integer,text)', 'research_release(uuid)',
    'research_store_items(uuid,jsonb)', 'research_gate()', 'research_claim(integer)',
    'research_item_failed(uuid,boolean)', 'research_ingest(uuid,jsonb)', 'research_archive_stale()'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP;
END $$;

-- ---- 10. Accept, from Discovery ---------------------------------------------
-- A person confirms a find: it needs a stage and a contractor, and the person
-- confirms or clears the suggested company. Then it is 'research' and can
-- reach a Daily 10.
CREATE OR REPLACE FUNCTION public.research_accept(_lead uuid, _stage public.project_stage, _contractor text, _company uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE _uid uuid := auth.uid(); l public.leads;
BEGIN
  IF _uid IS NULL OR NOT public.has_app_access(_uid) OR NOT public.is_sales_contributor(_uid) THEN
    RAISE EXCEPTION 'Not allowed | غير مسموح' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT * INTO l FROM public.leads WHERE id = _lead FOR UPDATE;
  IF NOT FOUND OR l.archived_at IS NOT NULL OR l.lead_stage <> 'detected' THEN
    RAISE EXCEPTION 'This find is no longer waiting for review | لم يعد بانتظار المراجعة' USING ERRCODE = 'check_violation';
  END IF;
  IF l.owner_id IS DISTINCT FROM _uid AND NOT public.is_pipeline_operator(_uid) THEN
    RAISE EXCEPTION 'Not allowed | غير مسموح' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _stage IS NULL OR _stage = 'unknown' OR length(btrim(coalesce(_contractor, ''))) NOT BETWEEN 2 AND 160 THEN
    RAISE EXCEPTION 'A stage and a contractor are needed to accept | المرحلة والمقاول مطلوبان' USING ERRCODE = 'check_violation';
  END IF;
  IF _company IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.companies WHERE id = _company) THEN
    RAISE EXCEPTION 'Unknown company' USING ERRCODE = 'check_violation';
  END IF;
  UPDATE public.leads
     SET lead_stage = 'research', project_stage_estimate = _stage, main_contractor_guess = btrim(_contractor),
         company_id = _company, reviewed_by = _uid, reviewed_at = now(),
         owner_id = coalesce(owner_id, public.target_pick_owner(_company, _contractor))
   WHERE id = _lead;
END $$;
REVOKE ALL ON FUNCTION public.research_accept(uuid, public.project_stage, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.research_accept(uuid, public.project_stage, text, uuid) TO authenticated;

-- ---- 11. Schedule -----------------------------------------------------------
-- fetch 00:30 UTC Sun–Thu (03:30 Riyadh); classify every 15 min until 02:45;
-- archive once a day. The key is read from Vault when the job runs.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname IN ('research-fetch', 'research-classify', 'research-archive');
    PERFORM cron.schedule('research-fetch', '30 0 * * 0-4', $job$
      SELECT net.http_post(
        url := 'https://lrfdtoexyeghrzynapyn.supabase.co/functions/v1/research-collect',
        headers := jsonb_build_object('Content-Type', 'application/json',
          'x-phc-sync-key', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'outlook_sync_key')),
        body := '{"mode":"fetch"}'::jsonb, timeout_milliseconds := 150000)
      WHERE (SELECT active FROM public.research_settings WHERE id);
    $job$);
    PERFORM cron.schedule('research-classify', '*/15 0-2 * * 0-4', $job$
      SELECT net.http_post(
        url := 'https://lrfdtoexyeghrzynapyn.supabase.co/functions/v1/research-collect',
        headers := jsonb_build_object('Content-Type', 'application/json',
          'x-phc-sync-key', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'outlook_sync_key')),
        body := '{"mode":"classify"}'::jsonb, timeout_milliseconds := 150000)
      WHERE public.research_gate() IS NULL;
    $job$);
    PERFORM cron.schedule('research-archive', '0 3 * * *', $job$ SELECT public.research_archive_stale(); $job$);
  END IF;
END $$;
