-- Daily 10 (2026-12-15, Mo: D1–D6 in docs/DECISIONS.md).
-- Every Riyadh working morning each active rep gets ten target leads to work,
-- ranked by a deterministic, explained score. Each pick is closed with one tap
-- (outcome + next date), which logs an activity on the company. Unclosed picks
-- stay on the list the next day and keep their place; the list never grows past
-- the rep's daily count, so a stalled list is visible instead of hidden.
--
--   pg_cron 02:00 UTC Sun–Thu ─▶ target_daily_build(day)
--        per active owner: open picks stay, fill up to daily_count by
--        target_priority() among eligible leads, record a run row
--   My Workspace ─▶ target_daily_list()  ─▶ one tap ─▶ target_pick_close()
--   Sales Management ─▶ target_daily_summary(from, to)

-- ── links a target card needs ───────────────────────────────────────────────
-- November's import kept the contractor in extra_data.company_id; a real key
-- lets the card join the company, its phone and its contacts.
ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS contact_id uuid REFERENCES public.contacts(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS next_touch_on date;
CREATE INDEX IF NOT EXISTS leads_company_id_idx ON public.leads (company_id);
COMMENT ON COLUMN public.leads.company_id IS
  'The contractor that buys the signage package. NULL for a joint venture: the names stay in main_contractor_guess.';
COMMENT ON COLUMN public.leads.next_touch_on IS
  'Earliest Riyadh day the Daily 10 may pick this lead again; set when a pick is closed.';

UPDATE public.leads l
   SET company_id = (l.extra_data->>'company_id')::uuid
 WHERE l.company_id IS NULL
   AND l.extra_data->>'company_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   AND EXISTS (SELECT 1 FROM public.companies c WHERE c.id = (l.extra_data->>'company_id')::uuid);

ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS phone text;
COMMENT ON COLUMN public.companies.phone IS 'Switchboard number. A person''s mobile belongs on contacts.';

-- ── who gets a list ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.target_daily_owners (
  owner_id    uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  daily_count integer NOT NULL DEFAULT 10 CHECK (daily_count BETWEEN 1 AND 30),
  active      boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.target_daily_owners ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Daily 10 owners readable by sales" ON public.target_daily_owners;
CREATE POLICY "Daily 10 owners readable by sales" ON public.target_daily_owners
  FOR SELECT TO authenticated USING (public.is_sales_contributor((SELECT auth.uid())));
-- The session boundary every public table carries (supplier_isolation_sweep).
DROP POLICY IF EXISTS audit_session_boundary ON public.target_daily_owners;
CREATE POLICY audit_session_boundary ON public.target_daily_owners AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.has_app_access(auth.uid()))) WITH CHECK ((SELECT public.has_app_access(auth.uid())));
REVOKE ALL ON public.target_daily_owners FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.target_daily_owners FROM authenticated;
GRANT SELECT ON public.target_daily_owners TO authenticated;

-- Profiles are provisioned by email, so ids differ per environment (D2: Marie and Faisal).
INSERT INTO public.target_daily_owners (owner_id)
SELECT id FROM public.profiles WHERE lower(email) IN ('marie@phc-sa.com', 'fisal@phc-sa.com')
ON CONFLICT (owner_id) DO NOTHING;

-- ── picks and runs ──────────────────────────────────────────────────────────
DO $$ BEGIN
  CREATE TYPE public.target_pick_outcome AS ENUM
    ('spoke', 'no_answer', 'meeting_booked', 'sent_info', 'wrong_contact', 'not_relevant');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.target_daily_picks (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id      uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  pick_date     date NOT NULL,
  lead_id       uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  rank          smallint NOT NULL CHECK (rank BETWEEN 1 AND 30),
  score         integer NOT NULL,
  reason        jsonb NOT NULL DEFAULT '{}'::jsonb,
  outcome       public.target_pick_outcome,
  note          text,
  next_touch_on date,
  activity_id   uuid REFERENCES public.activities(id) ON DELETE SET NULL,
  closed_at     timestamptz,
  closed_by     uuid REFERENCES public.profiles(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT target_pick_closed_has_outcome CHECK ((outcome IS NULL) = (closed_at IS NULL))
);
-- A lead is on a rep's list at most once until that pick is closed.
CREATE UNIQUE INDEX IF NOT EXISTS target_daily_picks_open_once
  ON public.target_daily_picks (owner_id, lead_id) WHERE closed_at IS NULL;
CREATE INDEX IF NOT EXISTS target_daily_picks_owner_day ON public.target_daily_picks (owner_id, pick_date);

CREATE TABLE IF NOT EXISTS public.target_daily_runs (
  owner_id   uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  run_date   date NOT NULL,
  list_size  integer NOT NULL,
  rolled     integer NOT NULL,
  added      integer NOT NULL,
  eligible   integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, run_date)
);
COMMENT ON TABLE public.target_daily_runs IS
  'One row per rep per built day: how long the list was and how much of it was carried over. The adoption measure reads it.';

ALTER TABLE public.target_daily_picks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.target_daily_runs  ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Own picks or pipeline managers" ON public.target_daily_picks;
CREATE POLICY "Own picks or pipeline managers" ON public.target_daily_picks
  FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()) OR public.is_pipeline_operator((SELECT auth.uid())));
DROP POLICY IF EXISTS "Own runs or pipeline managers" ON public.target_daily_runs;
CREATE POLICY "Own runs or pipeline managers" ON public.target_daily_runs
  FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()) OR public.is_pipeline_operator((SELECT auth.uid())));
DROP POLICY IF EXISTS audit_session_boundary ON public.target_daily_picks;
CREATE POLICY audit_session_boundary ON public.target_daily_picks AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.has_app_access(auth.uid()))) WITH CHECK ((SELECT public.has_app_access(auth.uid())));
DROP POLICY IF EXISTS audit_session_boundary ON public.target_daily_runs;
CREATE POLICY audit_session_boundary ON public.target_daily_runs AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.has_app_access(auth.uid()))) WITH CHECK ((SELECT public.has_app_access(auth.uid())));
-- Writes only through the functions below.
REVOKE ALL ON public.target_daily_picks, public.target_daily_runs FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.target_daily_picks, public.target_daily_runs FROM authenticated;
GRANT SELECT ON public.target_daily_picks, public.target_daily_runs TO authenticated;
GRANT ALL ON public.target_daily_picks, public.target_daily_runs, public.target_daily_owners TO service_role;

-- ── the score ───────────────────────────────────────────────────────────────
-- Deterministic and explained (parts). Signage is bought late, so timing is the
-- largest term and a gate; an unknown stage scores 0 and lowers confidence, it is
-- not a penalty. Contract values in the sheets are whole-package values, so they
-- count less than a signage estimate and on a log scale (giga projects must not
-- swamp everything). Constants live here on purpose: there is no outcome data yet
-- to tune weights against.
CREATE OR REPLACE FUNCTION public.target_priority(_lead_id uuid)
RETURNS TABLE (score integer, parts jsonb, confidence text, eligible boolean, hold_reason text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
DECLARE
  l public.leads%ROWTYPE;
  c public.companies%ROWTYPE;
  _pct numeric;
  _timing int := 0; _timing_known boolean := true;
  _rel int := 0; _value int := 0; _value_known boolean := true;
  _buyer int := 0; _tier int := 0;
  _contract numeric;
  _won boolean := false; _quoted boolean := false;
  _hold text;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT (public.has_app_access(auth.uid()) AND public.is_sales_contributor(auth.uid())) THEN
    RAISE EXCEPTION 'Not allowed | غير مسموح' USING ERRCODE = 'insufficient_privilege';
  END IF;

  SELECT * INTO l FROM public.leads WHERE id = _lead_id;
  IF NOT FOUND THEN RETURN; END IF;
  IF l.company_id IS NOT NULL THEN SELECT * INTO c FROM public.companies WHERE id = l.company_id; END IF;

  -- timing (35) and the gate
  _pct := CASE WHEN l.extra_data #>> '{completion,value}' ~ '^\d+(\.\d+)?$'
               THEN (l.extra_data #>> '{completion,value}')::numeric END;
  IF _pct IS NOT NULL THEN
    IF _pct > 95 THEN _hold := 'completed';
    ELSIF _pct < 30 THEN _hold := 'too_early';
    ELSIF _pct < 50 THEN _timing := 15;
    ELSIF _pct <= 85 THEN _timing := 35;
    ELSE _timing := 25;
    END IF;
  ELSE
    CASE l.project_stage_estimate::text
      WHEN 'completed' THEN _hold := 'completed';
      WHEN 'early_planning' THEN _hold := 'too_early';
      WHEN 'design_development' THEN _hold := 'too_early';
      WHEN 'tender' THEN _hold := 'too_early';
      WHEN 'excavation' THEN _hold := 'too_early';
      WHEN 'mep_finishing' THEN _timing := 35;
      WHEN 'near_handover' THEN _timing := 25;
      WHEN 'structure' THEN _timing := 20;
      WHEN 'under_construction' THEN _timing := 20;
      WHEN 'awarded' THEN _timing := 10;
      ELSE _timing_known := false;
    END CASE;
  END IF;

  -- relationship (25)
  IF l.company_id IS NOT NULL THEN
    SELECT bool_or(o.sales_stage::text = 'won'), bool_or(o.sales_stage::text <> 'won')
      INTO _won, _quoted
      FROM public.opportunities o
     WHERE o.company_id = l.company_id OR o.main_contractor_id = l.company_id;
    _rel := CASE WHEN coalesce(_won, false) THEN 15 ELSE 0 END
          + CASE WHEN c.company_type::text IN ('existing_client', 'previous_client') THEN 5 ELSE 0 END
          + CASE WHEN coalesce(_quoted, false) THEN 5 ELSE 0 END;
  END IF;

  -- value (20)
  _contract := CASE WHEN l.extra_data->>'contract_value' ~ '^\d+(\.\d+)?$'
                    THEN (l.extra_data->>'contract_value')::numeric END;
  IF coalesce(l.estimated_value, 0) > 0 THEN
    _value := CASE WHEN l.estimated_value >= 1000000 THEN 20 WHEN l.estimated_value >= 300000 THEN 15
                   WHEN l.estimated_value >= 100000 THEN 8 ELSE 4 END;
  ELSIF coalesce(_contract, 0) > 0 THEN
    _value := CASE WHEN _contract >= 1000000000 THEN 12 WHEN _contract >= 100000000 THEN 9
                   WHEN _contract >= 10000000 THEN 6 ELSE 3 END;
  ELSE
    _value_known := false;
  END IF;

  -- buyer identified (10)
  IF l.company_id IS NOT NULL
     OR (nullif(btrim(l.main_contractor_guess), '') IS NOT NULL AND l.main_contractor_guess !~ 'غير متحقق') THEN
    _buyer := 10;
  END IF;

  -- manual tier (10)
  _tier := CASE c.extra_data->>'target_tier' WHEN 'A' THEN 10 WHEN 'B' THEN 6 WHEN 'C' THEN 2 ELSE 0 END;

  IF c.company_type::text = 'do_not_target' THEN _hold := 'do_not_target'; END IF;

  score := _timing + _rel + _value + _buyer + _tier;
  parts := jsonb_build_object('timing', _timing, 'relationship', _rel, 'value', _value,
                              'buyer', _buyer, 'tier', _tier,
                              'won_before', coalesce(_won, false), 'quoted_before', coalesce(_quoted, false));
  confidence := CASE WHEN _timing_known AND _value_known THEN 'high'
                     WHEN _timing_known OR _value_known THEN 'medium' ELSE 'low' END;
  eligible := _hold IS NULL;
  hold_reason := _hold;
  RETURN NEXT;
END;
$$;
REVOKE ALL ON FUNCTION public.target_priority(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.target_priority(uuid) TO authenticated, service_role;

-- ── build a day's lists ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.target_daily_build(_day date DEFAULT NULL)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
DECLARE
  _d date := coalesce(_day, public.riyadh_date(now()));
  o record;
  _open int; _need int; _added int; _eligible int; _total int := 0;
BEGIN
  -- cron and the service role run with no user; a person must be a pipeline manager.
  IF auth.uid() IS NOT NULL AND NOT public.is_pipeline_operator(auth.uid()) THEN
    RAISE EXCEPTION 'Only a sales or BD manager can build the list | بناء القائمة لمدير المبيعات أو تطوير الأعمال'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  FOR o IN SELECT owner_id, daily_count FROM public.target_daily_owners WHERE active ORDER BY owner_id LOOP
    -- Idempotent: one build per rep per day.
    CONTINUE WHEN EXISTS (SELECT 1 FROM public.target_daily_runs r WHERE r.owner_id = o.owner_id AND r.run_date = _d);

    SELECT count(*) INTO _open FROM public.target_daily_picks p WHERE p.owner_id = o.owner_id AND p.closed_at IS NULL;
    _need := greatest(o.daily_count - _open, 0);

    DROP TABLE IF EXISTS pg_temp._cand;
    CREATE TEMP TABLE _cand (lead_id uuid, score int, parts jsonb, confidence text) ON COMMIT DROP;
    INSERT INTO _cand
    SELECT l.id, s.score, s.parts, s.confidence
      FROM public.leads l
      CROSS JOIN LATERAL public.target_priority(l.id) s
     WHERE l.owner_id = o.owner_id
       AND l.archived_at IS NULL
       -- detected / duplicate_check = no person has reviewed it yet (agent finds wait in Discovery)
       AND l.lead_stage::text NOT IN ('detected', 'duplicate_check', 'converted', 'rejected')
       AND l.converted_opportunity_id IS NULL
       AND l.duplicate_of IS NULL AND l.duplicate_of_lead_id IS NULL
       AND (l.next_touch_on IS NULL OR l.next_touch_on <= _d)
       AND s.eligible
       AND NOT EXISTS (SELECT 1 FROM public.target_daily_picks p
                        WHERE p.owner_id = o.owner_id AND p.lead_id = l.id
                          AND (p.closed_at IS NULL OR public.riyadh_date(p.closed_at) > _d - 14))
       -- touched from anywhere in the last 14 days (a call logged on the deal page counts)
       AND NOT EXISTS (SELECT 1 FROM public.activities a
                        WHERE l.company_id IS NOT NULL AND a.company_id = l.company_id
                          AND a.status = 'logged'
                          AND public.riyadh_date(a.occurred_at) > _d - 14);
    SELECT count(*) INTO _eligible FROM _cand;

    INSERT INTO public.target_daily_picks (owner_id, pick_date, lead_id, rank, score, reason)
    SELECT o.owner_id, _d, x.lead_id, (_open + x.rn)::smallint, x.score,
           x.parts || jsonb_build_object('confidence', x.confidence)
      FROM (SELECT c.*, row_number() OVER (ORDER BY c.score DESC, c.lead_id) AS rn FROM _cand c) x
     WHERE x.rn <= _need;
    GET DIAGNOSTICS _added = ROW_COUNT;

    INSERT INTO public.target_daily_runs (owner_id, run_date, list_size, rolled, added, eligible)
    VALUES (o.owner_id, _d, _open + _added, _open, _added, _eligible);
    _total := _total + _added;
  END LOOP;
  RETURN _total;
END;
$$;
REVOKE ALL ON FUNCTION public.target_daily_build(date) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.target_daily_build(date) TO authenticated, service_role;

-- ── today's list for one rep ────────────────────────────────────────────────
-- Open picks (oldest day first, then rank) plus what was closed today.
-- INVOKER: the picks policy decides whose list the caller may read.
CREATE OR REPLACE FUNCTION public.target_daily_list(_owner_id uuid DEFAULT NULL)
RETURNS TABLE (
  pick_id uuid, pick_date date, rank smallint, score integer, reason jsonb,
  outcome public.target_pick_outcome, closed_at timestamptz, rolled_over boolean,
  lead_id uuid, project_name text, location text, main_contractor_guess text,
  lead_extra jsonb, research_notes text, source_url text,
  company_id uuid, company_name text, company_phone text, company_website text,
  contact_name text, contact_title text, contact_phone text, contact_linkedin text,
  built_today boolean
)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public, pg_temp
AS $$
  WITH me AS (SELECT coalesce(_owner_id, auth.uid()) AS owner_id, public.riyadh_date(now()) AS d)
  SELECT p.id, p.pick_date, p.rank, p.score, p.reason, p.outcome, p.closed_at, p.pick_date < me.d,
         l.id, l.project_name, l.location, l.main_contractor_guess, l.extra_data, l.research_notes, l.source_url,
         co.id, co.name, co.phone, co.website,
         ct.name, ct.title, ct.phone, ct.linkedin,
         EXISTS (SELECT 1 FROM public.target_daily_runs r WHERE r.owner_id = me.owner_id AND r.run_date = me.d)
    FROM me
    JOIN public.target_daily_picks p ON p.owner_id = me.owner_id
    JOIN public.leads l ON l.id = p.lead_id
    LEFT JOIN public.companies co ON co.id = l.company_id
    LEFT JOIN public.contacts ct ON ct.id = l.contact_id
   WHERE p.closed_at IS NULL OR public.riyadh_date(p.closed_at) = me.d
   ORDER BY (p.closed_at IS NOT NULL), p.pick_date, p.rank;
$$;
GRANT EXECUTE ON FUNCTION public.target_daily_list(uuid) TO authenticated;

-- ── close a pick with one tap ───────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.target_pick_close(
  _pick_id uuid, _outcome public.target_pick_outcome, _note text DEFAULT NULL, _next_touch_on date DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
DECLARE
  _uid uuid := auth.uid();
  _today date := public.riyadh_date(now());
  p public.target_daily_picks%ROWTYPE;
  l public.leads%ROWTYPE;
  _next date := _next_touch_on;
  _activity uuid;
BEGIN
  -- Refuse an account outside the app (a supplier) before looking anything up.
  IF _uid IS NULL OR NOT public.has_app_access(_uid) THEN
    RAISE EXCEPTION 'Sign in required | يلزم تسجيل الدخول' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT * INTO p FROM public.target_daily_picks WHERE id = _pick_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pick not found | العنصر غير موجود' USING ERRCODE = 'no_data_found';
  END IF;
  IF p.owner_id <> _uid AND NOT public.is_pipeline_operator(_uid) THEN
    RAISE EXCEPTION 'Not your list | ليست قائمتك' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p.closed_at IS NOT NULL THEN
    RAISE EXCEPTION 'already_closed | أُغلق مسبقًا' USING ERRCODE = 'check_violation';
  END IF;

  IF _outcome = 'not_relevant' THEN
    _next := coalesce(_next, _today + 180);
  ELSIF _next IS NULL THEN
    RAISE EXCEPTION 'Choose the next date | اختر موعد المتابعة التالي' USING ERRCODE = 'check_violation';
  END IF;
  IF _next < _today THEN
    RAISE EXCEPTION 'The next date cannot be in the past | لا يكون الموعد التالي في الماضي' USING ERRCODE = 'check_violation';
  END IF;

  SELECT * INTO l FROM public.leads WHERE id = p.lead_id;

  INSERT INTO public.activities (activity_type, status, occurred_at, company_id, contact_id, owner_id, created_by, summary)
  VALUES (CASE WHEN _outcome IN ('sent_info', 'not_relevant') THEN 'note' ELSE 'call' END::public.activity_type,
          'logged', now(), l.company_id, l.contact_id, p.owner_id, _uid,
          'Daily 10 · ' || coalesce(l.project_name, '') || ' · ' || _outcome::text
            || CASE WHEN nullif(btrim(_note), '') IS NOT NULL THEN ' — ' || btrim(_note) ELSE '' END)
  RETURNING id INTO _activity;

  UPDATE public.leads SET next_touch_on = _next WHERE id = p.lead_id;

  UPDATE public.target_daily_picks
     SET outcome = _outcome, note = nullif(btrim(_note), ''), next_touch_on = _next,
         activity_id = _activity, closed_at = now(), closed_by = _uid
   WHERE id = _pick_id;

  RETURN jsonb_build_object('pick_id', _pick_id, 'outcome', _outcome, 'next_touch_on', _next, 'activity_id', _activity);
END;
$$;
REVOKE ALL ON FUNCTION public.target_pick_close(uuid, public.target_pick_outcome, text, date) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.target_pick_close(uuid, public.target_pick_outcome, text, date) TO authenticated;

-- ── Mo's weekly read ────────────────────────────────────────────────────────
-- Per rep and day: list size, how many were closed that day, meetings booked.
-- INVOKER: a rep sees only their own rows.
CREATE OR REPLACE FUNCTION public.target_daily_summary(_from date, _to date)
RETURNS TABLE (owner_id uuid, owner_name text, run_date date, list_size integer, rolled integer,
               closed_that_day integer, meetings integer)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public, pg_temp
AS $$
  SELECT r.owner_id, pr.full_name, r.run_date, r.list_size, r.rolled,
         (SELECT count(*)::int FROM public.target_daily_picks p
           WHERE p.owner_id = r.owner_id AND p.closed_at IS NOT NULL
             AND public.riyadh_date(p.closed_at) = r.run_date),
         (SELECT count(*)::int FROM public.target_daily_picks p
           WHERE p.owner_id = r.owner_id AND p.outcome = 'meeting_booked'
             AND public.riyadh_date(p.closed_at) = r.run_date)
    FROM public.target_daily_runs r
    LEFT JOIN public.profiles pr ON pr.id = r.owner_id
   WHERE r.run_date BETWEEN _from AND _to
   ORDER BY pr.full_name, r.run_date;
$$;
GRANT EXECUTE ON FUNCTION public.target_daily_summary(date, date) TO authenticated;

-- ── schedule ────────────────────────────────────────────────────────────────
-- 02:00 UTC = 05:00 Riyadh, Sunday to Thursday.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'target-daily-10';
    PERFORM cron.schedule('target-daily-10', '0 2 * * 0-4', $job$ SELECT public.target_daily_build(); $job$);
  END IF;
END $$;
