-- =============================================================================
-- Express lane (Mo, 2026-12-17): a NEW pricing file can skip the supplier round
-- and the GM. Package review, then the system prices every line from the
-- 2025-2026 price book, Zayed (estimation + finance) types the cost of any line
-- the book has no evidence for, edits what he disagrees with, and approves.
-- Design: docs/superpowers/specs/2026-12-17-pricing-express-lane-design.md.
--
-- WHAT THIS DOES NOT WEAKEN (the point of reading this file):
--   * Nothing here is reachable from the normal path: every new rule is keyed
--     on pricing_files.lane = 'express' or on the price's own figure_set_agent
--     marker, both set only by the RPCs below.
--   * The approver is still never the figure-setter. In the express lane the
--     figure is set by an explicit agent identity ('express_pricer'), stamped
--     on the price by a transaction flag only these RPCs can raise; figure_set_by
--     stays NULL. A human who touches the figure (the price, its estimation) in
--     any other way clears the marker and becomes figure_set_by, and then
--     the existing rule (finance may not approve a figure it typed) bites.
--   * Zayed triggering the build never makes him the figure-setter: the stamp
--     is the agent's whoever clicked.
--   * Every express price line carries price_source agent_prefill (the system's
--     proposal) until Zayed types a cost for it (then human). The agent quote is
--     a supplier_quotes row with source agent_prefill, so the 2026-12-12
--     guards (flag-only, immutable source) and the price-book decision capture
--     keep treating it as a proposal, never as evidence.
--
-- Additive: columns, one table, one vendor row, one setting, new functions, and
-- replacements of existing functions that differ from their last definition only
-- where marked "express".
-- =============================================================================

-- ---- 1. Columns, the line table, the system vendor ---------------------------
ALTER TABLE public.pricing_files
  ADD COLUMN IF NOT EXISTS lane text NOT NULL DEFAULT 'normal' CHECK (lane IN ('normal','express')),
  ADD COLUMN IF NOT EXISTS express_started_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS express_started_at timestamptz;
COMMENT ON COLUMN public.pricing_files.lane IS
  'normal = supplier round, GM sets, finance reviews. express = the system prices from the price book, finance (Zayed) reviews and approves. Set by pricing_express_start only.';

ALTER TABLE public.internal_prices
  ADD COLUMN IF NOT EXISTS figure_set_agent text CHECK (figure_set_agent IS NULL OR figure_set_agent = 'express_pricer');
GRANT SELECT (figure_set_agent) ON public.internal_prices TO authenticated;
COMMENT ON COLUMN public.internal_prices.figure_set_agent IS
  'Set when the system, not a person, set the figure (express lane). figure_set_by is then NULL. Stamped by the guard under a flag only pricing_express_approve raises; a human change of the figure clears it.';

-- One row per BOQ line of an express file: where its cost came from, and the
-- band the system saw when it priced (so the screen and the audit can say how
-- much evidence stood behind each line, and so the accuracy can be measured
-- later on lines the approver changed or left alone).
CREATE TABLE IF NOT EXISTS public.pricing_express_lines (
  file_id          uuid NOT NULL REFERENCES public.pricing_files(id) ON DELETE RESTRICT,
  boq_line_id      uuid NOT NULL REFERENCES public.boq_lines(id) ON DELETE RESTRICT,
  price_source     text CHECK (price_source IN ('agent_prefill','human')),
  unit_cost_sar    numeric(14,2) CHECK (unit_cost_sar IS NULL OR unit_cost_sar >= 0),
  family           text,
  tenders          integer NOT NULL DEFAULT 0,
  newest_year      integer,
  cost_low_sar     numeric,
  cost_mid_sar     numeric,
  cost_high_sar    numeric,
  selling_tenders  integer NOT NULL DEFAULT 0,
  selling_mid_sar  numeric,
  selling_from_book boolean NOT NULL DEFAULT false,
  built_at         timestamptz NOT NULL DEFAULT now(),
  typed_by         uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  typed_at         timestamptz,
  PRIMARY KEY (file_id, boq_line_id),
  CONSTRAINT pricing_express_lines_cost_has_source CHECK ((price_source IS NULL) = (unit_cost_sar IS NULL))
);
COMMENT ON TABLE public.pricing_express_lines IS
  'Express lane: per line, the price source (agent_prefill until a pricer types the cost, then human; NULL = no evidence and no cost yet) and the price-book band behind it. Written only by the pricing_express_* functions.';
ALTER TABLE public.pricing_express_lines ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pricing_express_lines FROM anon, authenticated;
GRANT SELECT ON public.pricing_express_lines TO authenticated;
GRANT ALL ON public.pricing_express_lines TO service_role;
DROP POLICY IF EXISTS "Cost holders read express lines" ON public.pricing_express_lines;
CREATE POLICY "Cost holders read express lines" ON public.pricing_express_lines FOR SELECT TO authenticated
  USING (public.can_read_commercial_cost((SELECT auth.uid()))
         AND EXISTS (SELECT 1 FROM public.pricing_files f WHERE f.id = file_id
                      AND (public.is_pricer((SELECT auth.uid())) OR public.can_read_boq(f.opportunity_id, (SELECT auth.uid())))));
DROP POLICY IF EXISTS audit_session_boundary ON public.pricing_express_lines;
CREATE POLICY audit_session_boundary ON public.pricing_express_lines AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.has_app_access(auth.uid()))) WITH CHECK ((SELECT public.has_app_access(auth.uid())));

-- The system's own "supplier": the vendor the agent quote hangs on. It is not a
-- supplier and nobody can send it a request (the trigger below refuses any quote
-- on it that is not agent_prefill). The converse is not enforced: the existing
-- pre-fill path writes agent_prefill quotes on real vendors.
INSERT INTO public.vendors (id, name, scope)
VALUES ('00000000-0000-4000-8000-00000e2ee551', 'PHC price book (system)',
        'The express pricing lane proposes costs from the price book under this name. Not a supplier.')
ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public._pricing_express_vendor_pairing()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.vendor_id = '00000000-0000-4000-8000-00000e2ee551'::uuid AND NEW.source IS DISTINCT FROM 'agent_prefill' THEN
    RAISE EXCEPTION 'The price book vendor carries agent_prefill quotes only. | مورد سجل الأسعار للعروض الآلية فقط.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public._pricing_express_vendor_pairing() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS supplier_quotes_express_vendor_pairing ON public.supplier_quotes;
CREATE TRIGGER supplier_quotes_express_vendor_pairing BEFORE INSERT OR UPDATE OF vendor_id, source ON public.supplier_quotes
  FOR EACH ROW EXECUTE FUNCTION public._pricing_express_vendor_pairing();

-- ---- 2. The setting: how big an express file may be --------------------------
-- A setting, not a constant (DECISIONS 2026-12-12: an agent as figure-setter
-- needs its own signed decision with a value cap). Above it the normal path is
-- required. Only the GM changes it: finance (Zayed) approves express files, so
-- he must not be able to raise his own ceiling.
ALTER TABLE public.logistics_rates DROP CONSTRAINT IF EXISTS logistics_rates_key_check;
ALTER TABLE public.logistics_rates ADD CONSTRAINT logistics_rates_key_check CHECK (key IN (
  'container_rate','customs_pct','clearing_fee','delivery_jeddah','delivery_riyadh',
  'install_fallback_pct','default_margin_pct','express_max_file_value_sar'));
INSERT INTO public.logistics_rates (key, value, currency, note) VALUES
  ('express_max_file_value_sar', 300000, 'SAR',
   'Largest selling total an express-lane file may carry; above it the normal path is required. Set to 300,000 by Mo on 2026-12-17 (no production BOQ data yet): at the measured accuracy a quarter of a file this size is about SAR 75,000. Only the GM changes it.')
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.logistics_rates_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE u uuid := auth.uid();
BEGIN
  IF u IS NULL THEN RETURN NEW; END IF;
  IF 'default_margin_pct' IN (OLD.key, NEW.key) THEN
    IF NOT public.can_set_pricing_margins(u) THEN
      RAISE EXCEPTION 'Only the GM or finance change the default margin. | الهامش الافتراضي يغيّره المدير العام أو المالية.'
        USING ERRCODE = '42501';
    END IF;
  -- express: the ceiling of the lane finance approves in is not finance's to raise.
  ELSIF 'express_max_file_value_sar' IN (OLD.key, NEW.key) THEN
    IF NOT coalesce(public.can_approve_final_price(u), false) THEN
      RAISE EXCEPTION 'Only the GM changes the express lane limit. | حد المسار السريع يغيّره المدير العام.'
        USING ERRCODE = '42501';
    END IF;
  ELSIF NOT coalesce(public.is_pricer(u), false) THEN
    RAISE EXCEPTION 'Only estimation or finance change cost rates. | أسعار التكلفة يغيّرها التقدير أو المالية.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.logistics_rates_guard() FROM PUBLIC, anon, authenticated;

-- ---- 3. The state machine: three explicit new moves --------------------------
-- 'express' moves are made by the express functions only (pricing_file_move
-- refuses any rule that is not 'pricer' or 'gm'); 'system' by the BOQ trigger.
CREATE OR REPLACE VIEW public.pricing_file_transitions AS
SELECT * FROM (VALUES
  ('received'::public.pricing_file_state,       'package_review'::public.pricing_file_state, 'pricer'),
  ('package_review',  'needs_info',      'rpc_needs_info'),
  ('needs_info',      'package_review',  'rpc_answer'),
  ('package_review',  'boq_frozen',      'pricer'),
  ('boq_frozen',      'at_supplier',     'pricer'),
  ('at_supplier',     'supplier_priced', 'pricer'),
  ('supplier_priced', 'at_supplier',     'pricer'),
  ('supplier_priced', 'selling_build',   'gm'),
  ('selling_build',   'price_review',    'system'),
  ('price_review',    'approved',        'system'),
  ('price_review',    'selling_build',   'system'),
  ('price_review',    'at_supplier',     'pricer'),
  ('approved',        'quoted',          'system'),
  ('quoted',          'boq_frozen',      'pricer'),
  ('quoted',          'package_review',  'rpc_client_round'),
  ('boq_frozen',      'selling_build',   'express'),
  ('selling_build',   'boq_frozen',      'express'),
  ('selling_build',   'package_review',  'system')
) AS t(from_state, to_state, who);
GRANT SELECT ON public.pricing_file_transitions TO authenticated;

-- ---- 4. The agent quote may be written on the frozen BOQ ---------------------
-- 20261104160000's gate, plus: an express file in the selling build. The flag is
-- still a revision id only a SECURITY DEFINER function sets.
CREATE OR REPLACE FUNCTION public._pricing_supplier_entry_open(_revision_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _revision_id IS NOT NULL
     AND coalesce(current_setting('phc.pricing_supplier_entry', true), '') = _revision_id::text
     AND EXISTS (SELECT 1 FROM public.pricing_files f
                  WHERE f.boq_revision_id = _revision_id
                    AND (f.state = 'at_supplier' OR (f.lane = 'express' AND f.state = 'selling_build')));
$$;
REVOKE ALL ON FUNCTION public._pricing_supplier_entry_open(uuid) FROM PUBLIC, anon, authenticated;

-- ---- 5. The price guards -------------------------------------------------------
CREATE OR REPLACE FUNCTION public.internal_price_insert_guard()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF current_user = 'authenticated'
     AND NEW.status NOT IN ('draft','internal_price_proposed') THEN
    RAISE EXCEPTION 'A new price starts as a draft or a proposal; review moves it on. | يبدأ السعر الجديد مسودة أو مقترحًا، والمراجعة تنقله بعد ذلك.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  NEW.figure_set_by := coalesce(auth.uid(), NEW.figure_set_by);
  NEW.figure_set_agent := NULL;   -- express: the agent is stamped by an update under the flag, never on insert
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.internal_price_insert_guard() FROM PUBLIC, anon, authenticated;

-- 20261103140000's guard, changed only where marked "express".
CREATE OR REPLACE FUNCTION public.internal_price_transition_guard()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE _ok BOOLEAN := FALSE; _uid UUID := auth.uid();
        _file_state public.pricing_file_state; _in_file BOOLEAN;
        _is_finance BOOLEAN; _is_proposer BOOLEAN;
        _agent BOOLEAN; _xflag BOOLEAN;
BEGIN
  _file_state := public._pricing_price_file_state(NEW.id);
  _in_file := _file_state IS NOT NULL;
  -- express: did the system set this figure, and is the express function the caller?
  _agent := OLD.figure_set_agent IS NOT NULL;
  _xflag := coalesce(current_setting('pricing.express_price', true), '') = NEW.id::text;

  IF OLD.status = 'gm_approved' THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      RAISE EXCEPTION 'An approved price is final; propose a new price instead. | السعر المعتمد نهائي — اقترح سعرًا جديدًا.'
        USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF (to_jsonb(NEW) - ARRAY['margin_value','margin_percentage','updated_at'])
       IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['margin_value','margin_percentage','updated_at']) THEN
      RAISE EXCEPTION 'An approved price is final; propose a new price instead. | السعر المعتمد نهائي — اقترح سعرًا جديدًا.';
    END IF;
    RETURN OLD;
  END IF;

  IF OLD.status = 'gm_pending' AND (
       NEW.proposed_price IS DISTINCT FROM OLD.proposed_price
       OR NEW.estimation_id IS DISTINCT FROM OLD.estimation_id
       OR NEW.below_floor_justification IS DISTINCT FROM OLD.below_floor_justification
       OR NEW.proposed_by IS DISTINCT FROM OLD.proposed_by
       OR NEW.proposed_at IS DISTINCT FROM OLD.proposed_at) THEN
    RAISE EXCEPTION 'A price under review cannot change; return it first. | لا يُعدَّل سعر قيد المراجعة؛ أرجعه أولاً.';
  END IF;

  -- Who last set the figure. express: the stamp (agent set, nobody typed it) and
  -- the approver's own words (the below-floor justification) leave authorship
  -- alone; any other change of the figure makes the session its author and
  -- clears the agent. The agent marker can never be written from a payload.
  IF _xflag AND NEW.figure_set_agent = 'express_pricer' AND OLD.figure_set_agent IS NULL
     AND NEW.status = OLD.status
     AND NEW.proposed_price IS NOT DISTINCT FROM OLD.proposed_price
     AND NEW.estimation_id IS NOT DISTINCT FROM OLD.estimation_id THEN
    NEW.figure_set_by := NULL;
  ELSIF _xflag AND _agent
     AND NEW.proposed_price IS NOT DISTINCT FROM OLD.proposed_price
     AND NEW.estimation_id IS NOT DISTINCT FROM OLD.estimation_id THEN
    NEW.figure_set_by := OLD.figure_set_by;
    NEW.figure_set_agent := OLD.figure_set_agent;
  ELSIF NEW.proposed_price IS DISTINCT FROM OLD.proposed_price
     OR NEW.estimation_id IS DISTINCT FROM OLD.estimation_id
     OR NEW.below_floor_justification IS DISTINCT FROM OLD.below_floor_justification THEN
    NEW.figure_set_by := _uid;
    NEW.figure_set_agent := NULL;
  ELSE
    NEW.figure_set_by := OLD.figure_set_by;
    NEW.figure_set_agent := OLD.figure_set_agent;
  END IF;

  IF _in_file AND (
       NEW.proposed_price IS DISTINCT FROM OLD.proposed_price
       OR NEW.estimation_id IS DISTINCT FROM OLD.estimation_id
       OR NEW.below_floor_justification IS DISTINCT FROM OLD.below_floor_justification)
     AND NOT (coalesce(public.can_approve_final_price(_uid), FALSE)
              OR coalesce(public.is_pricer(_uid), FALSE)) THEN
    RAISE EXCEPTION 'In a pricing file only the GM or a pricer edits the price. | في ملف التسعير لا يعدّل السعر إلا المدير العام أو المسعّر.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF NEW.status = OLD.status THEN
    IF NEW.proposed_by               IS DISTINCT FROM OLD.proposed_by
       OR NEW.proposed_at            IS DISTINCT FROM OLD.proposed_at
       OR NEW.commercial_reviewed_by IS DISTINCT FROM OLD.commercial_reviewed_by
       OR NEW.commercial_reviewed_at IS DISTINCT FROM OLD.commercial_reviewed_at
       OR NEW.finance_reviewed_by    IS DISTINCT FROM OLD.finance_reviewed_by
       OR NEW.finance_reviewed_at    IS DISTINCT FROM OLD.finance_reviewed_at
       OR NEW.gm_decided_by          IS DISTINCT FROM OLD.gm_decided_by
       OR NEW.gm_decided_at          IS DISTINCT FROM OLD.gm_decided_at THEN
      RAISE EXCEPTION 'Who proposed or reviewed a price is recorded by its moves, not edited. | من اقترح السعر أو راجعه يُسجَّل بالانتقالات ولا يُعدَّل.';
    END IF;
    NEW.updated_at := now();
    RETURN NEW;
  END IF;

  _ok := (OLD.status, NEW.status) IN (
    ('draft','cost_complete'),
    ('cost_complete','internal_price_proposed'),
    ('commercial_review','finance_review'),
    ('gm_pending','gm_approved'),
    ('returned','internal_price_proposed')
  )
  OR (OLD.status = 'internal_price_proposed' AND NEW.status = 'gm_pending' AND _in_file)
  OR (OLD.status = 'internal_price_proposed' AND NEW.status = 'commercial_review' AND NOT _in_file)
  OR (OLD.status = 'finance_review' AND NEW.status = 'gm_pending' AND NOT _in_file)
  OR (NEW.status = 'returned' AND OLD.status <> 'gm_approved');

  IF NOT _ok THEN
    IF _in_file AND NEW.status IN ('gm_pending','commercial_review') THEN
      RAISE EXCEPTION 'In a pricing file the GM proposes the price for review. | في ملف التسعير يقترح المدير العام السعر للمراجعة.'
        USING ERRCODE = 'check_violation';
    END IF;
    RAISE EXCEPTION 'Illegal price transition % -> %. The chain is draft, cost_complete, internal_price_proposed, commercial_review, finance_review, gm_pending, gm_approved. | انتقال غير مسموح.',
      OLD.status, NEW.status USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.status = 'gm_approved' THEN
    IF _in_file THEN
      -- express: a figure the system set is approved by finance when no person
      -- has touched it (figure_set_by is NULL); otherwise the original rule.
      IF NOT (public.has_role(_uid, 'finance_manager'::public.app_role)
              AND ((_agent AND OLD.figure_set_by IS NULL AND coalesce(public.is_pricer(_uid), FALSE))
                   OR (NOT _agent
                       AND public.can_approve_final_price(OLD.proposed_by)
                       AND OLD.proposed_by IS DISTINCT FROM _uid
                       AND OLD.figure_set_by IS DISTINCT FROM _uid))) THEN
        RAISE EXCEPTION 'Finance reviews and approves the price the GM set, never one it proposed or typed itself. | المالية تراجع وتعتمد السعر الذي وضعه المدير العام، لا سعرًا اقترحته أو أدخلته بنفسها.'
          USING ERRCODE = 'insufficient_privilege';
      END IF;
      IF _file_state <> 'price_review' THEN
        RAISE EXCEPTION 'A price is approved while its file is in price review. | يُعتمد السعر وملفه في مراجعة السعر.';
      END IF;
    ELSIF NOT public.can_approve_final_price(_uid) THEN
      RAISE EXCEPTION 'Only the General Manager, or an active delegate, may approve a final price. | اعتماد السعر النهائي يقتصر على المدير العام أو مفوّض ساري.'
        USING ERRCODE = 'insufficient_privilege';
    END IF;
  END IF;
  IF NEW.status = 'finance_review'
     AND _uid IS NOT NULL
     AND NOT public.has_role(_uid, 'finance_manager'::public.app_role) THEN
    RAISE EXCEPTION 'Only finance may take a price into finance review.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF OLD.status = 'internal_price_proposed' AND NEW.status = 'gm_pending' THEN
    -- express: the system's proposal is made by the express function for a pricer;
    -- everything else is the GM's, as before.
    IF NOT (public.can_approve_final_price(_uid)
            OR (_agent AND _xflag AND coalesce(public.is_pricer(_uid), FALSE))) THEN
      RAISE EXCEPTION 'The GM sets and proposes the selling price. | سعر البيع يضعه ويقترحه المدير العام.'
        USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF _file_state <> 'selling_build' THEN
      RAISE EXCEPTION 'A price is proposed from the selling build. | يُقترح السعر من مرحلة بناء سعر البيع.';
    END IF;
    IF public._pricing_price_has_open_extras(NEW.id) THEN
      RAISE EXCEPTION 'Accept or dismiss every suggested item before proposing. | اقبل أو ارفض كل بند مقترح قبل اقتراح السعر.';
    END IF;
  END IF;
  IF NEW.status = 'returned' AND _in_file THEN
    _is_finance  := coalesce(public.has_role(_uid, 'finance_manager'::public.app_role), FALSE);
    _is_proposer := _uid IS NOT NULL AND OLD.proposed_by IS NOT DISTINCT FROM _uid;
    IF NOT (_is_finance OR _is_proposer
            OR (OLD.status = 'gm_pending' AND _file_state = 'at_supplier'
                AND coalesce(public.is_pricer(_uid), FALSE))) THEN
      RAISE EXCEPTION 'Only finance, or whoever proposed the price, may return it. | إرجاع السعر يقتصر على المالية أو من اقترحه.'
        USING ERRCODE = 'insufficient_privilege';
    END IF;
  END IF;
  IF NEW.status = 'commercial_review'
     AND _uid IS NOT NULL
     AND NOT public.is_pipeline_operator(_uid) THEN
    RAISE EXCEPTION 'Only a pipeline operator may take a price into commercial review.' USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF _in_file THEN
    NEW.proposed_by            := OLD.proposed_by;            NEW.proposed_at            := OLD.proposed_at;
    NEW.commercial_reviewed_by := OLD.commercial_reviewed_by; NEW.commercial_reviewed_at := OLD.commercial_reviewed_at;
    NEW.finance_reviewed_by    := OLD.finance_reviewed_by;    NEW.finance_reviewed_at    := OLD.finance_reviewed_at;
    NEW.gm_decided_by          := OLD.gm_decided_by;          NEW.gm_decided_at          := OLD.gm_decided_at;
  END IF;
  IF NEW.status = 'commercial_review' THEN
    NEW.commercial_reviewed_by := _uid; NEW.commercial_reviewed_at := now();
  ELSIF NEW.status = 'finance_review' THEN
    NEW.finance_reviewed_by := _uid;    NEW.finance_reviewed_at := now();
  ELSIF NEW.status = 'gm_approved' AND _in_file THEN
    NEW.finance_reviewed_by := _uid;    NEW.finance_reviewed_at := now();
    NEW.gm_decided_by := OLD.proposed_by; NEW.gm_decided_at := now();   -- express: NULL, no GM decided
  ELSIF NEW.status = 'returned' AND _in_file THEN
    IF _is_proposer AND public.can_approve_final_price(_uid) THEN
      NEW.gm_decided_by := _uid;        NEW.gm_decided_at := now();
    ELSIF _is_finance THEN
      NEW.finance_reviewed_by := _uid;  NEW.finance_reviewed_at := now();
      NEW.gm_decided_by := NULL;        NEW.gm_decided_at := NULL;
    END IF;
  ELSIF NEW.status IN ('gm_approved','returned') THEN
    NEW.gm_decided_by := _uid;          NEW.gm_decided_at := now();
  ELSIF NEW.status = 'gm_pending' AND OLD.status = 'internal_price_proposed' THEN
    -- express: the system is the proposer, so nobody poses as one.
    NEW.proposed_by := CASE WHEN _agent THEN NULL ELSE _uid END;
    NEW.proposed_at := now();
  ELSIF NEW.status = 'internal_price_proposed' AND _in_file THEN
    NEW.proposed_by := _uid;            NEW.proposed_at := now();
  ELSIF NEW.status = 'internal_price_proposed' THEN
    NEW.proposed_by := coalesce(NEW.proposed_by, _uid);
    NEW.proposed_at := coalesce(NEW.proposed_at, now());
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.internal_price_transition_guard() FROM PUBLIC, anon, authenticated;

-- ---- 6. Build: the GM's, or the express function's ----------------------------
-- 20261104150000's function, changed only in its first permission check:
-- express = the flag pricing_express_approve raises for THIS file.
CREATE OR REPLACE FUNCTION public.pricing_file_build_price(_file_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); f public.pricing_files; p public.internal_prices; e public.estimations;
        t record; t2 record; reuse_est boolean;
BEGIN
  IF NOT (coalesce(public.can_approve_final_price(u), false)
          OR coalesce(current_setting('pricing.express', true), '') = _file_id::text) THEN
    RAISE EXCEPTION 'The GM builds the selling price. | سعر البيع يبنيه المدير العام.' USING ERRCODE = '42501';
  END IF;
  IF NOT coalesce(public.can_read_commercial_cost(u), false) THEN
    RAISE EXCEPTION 'Building the price needs cost access. | بناء السعر يحتاج صلاحية رؤية التكلفة.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO f FROM public.pricing_files WHERE id = _file_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unknown pricing file. | ملف التسعير غير موجود.' USING ERRCODE = '23514';
  END IF;
  IF f.state <> 'selling_build' THEN
    RAISE EXCEPTION 'The price is built in the selling build. | يُبنى السعر في مرحلة بناء سعر البيع.' USING ERRCODE = 'P0001';
  END IF;
  IF f.boq_revision_id IS NULL OR NOT public.boq_revision_is_frozen(f.boq_revision_id) THEN
    RAISE EXCEPTION 'The file''s BOQ is not frozen. | كميات الملف غير مجمّدة.' USING ERRCODE = 'P0001';
  END IF;

  IF f.estimation_id IS NOT NULL THEN
    SELECT * INTO e FROM public.estimations WHERE id = f.estimation_id FOR UPDATE;
  END IF;
  IF f.internal_price_id IS NOT NULL THEN
    SELECT * INTO p FROM public.internal_prices WHERE id = f.internal_price_id FOR UPDATE;
    IF p.status NOT IN ('internal_price_proposed','returned') THEN
      RAISE EXCEPTION 'The file''s price is %, so it cannot be rebuilt. | سعر الملف في حالة %، فلا يمكن إعادة بنائه.', p.status, p.status
        USING ERRCODE = 'P0001';
    END IF;
  END IF;
  PERFORM public._pricing_file_assert_link(f.id, f.estimation_id, f.internal_price_id);

  IF EXISTS (SELECT 1 FROM public.supplier_quote_lines l JOIN public.supplier_quotes q ON q.id = l.supplier_quote_id
              WHERE q.boq_revision_id = f.boq_revision_id AND l.is_selected) THEN
    RAISE EXCEPTION 'A supplier line on this BOQ revision is marked selected, so the margin would ignore the grid; open a new BOQ revision. | أحد بنود المورد في هذا الإصدار مُعلَّم كمختار فيتجاهل الهامش الجدول؛ افتح إصدار كميات جديداً.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO t FROM public.pricing_selling_totals WHERE file_id = f.id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The file has no lines to price. | لا توجد بنود للتسعير في الملف.' USING ERRCODE = 'P0001';
  END IF;
  IF t.line_count = 0 THEN
    RAISE EXCEPTION 'The file has no lines to price. | لا توجد بنود للتسعير في الملف.' USING ERRCODE = 'P0001';
  END IF;
  IF t.unpriced_lines > 0 THEN
    RAISE EXCEPTION '% line(s) have no price yet (no supplier price in SAR, or no margin). | % بند بلا سعر بعد (لا سعر مورد بالريال أو لا هامش).', t.unpriced_lines, t.unpriced_lines
      USING ERRCODE = 'P0001';
  END IF;
  IF t.screen_price_missing_lines > 0 THEN
    RAISE EXCEPTION '% line(s) use the with-screen price but the supplier gave none; enter it or choose the normal price. | % بند يستخدم سعر الشاشة ولم يحدده المورد؛ أدخله أو اختر السعر العادي.', t.screen_price_missing_lines, t.screen_price_missing_lines
      USING ERRCODE = 'P0001';
  END IF;
  IF t.multi_quote_lines > 0 THEN
    RAISE EXCEPTION 'A line has prices from more than one supplier; one supplier per file in this release. | أحد البنود له أسعار من أكثر من مورد؛ مورد واحد لكل ملف في هذا الإصدار.'
      USING ERRCODE = 'P0001';
  END IF;
  IF t.total_selling IS NULL OR t.total_selling <= 0 THEN
    RAISE EXCEPTION 'The selling total is zero. | إجمالي البيع صفر.' USING ERRCODE = 'P0001';
  END IF;

  reuse_est := e.id IS NOT NULL AND e.boq_revision_id = f.boq_revision_id
               AND NOT EXISTS (SELECT 1 FROM public.internal_prices ip
                                WHERE ip.estimation_id = e.id AND ip.status IN ('gm_pending','gm_approved'));
  IF reuse_est THEN
    UPDATE public.estimations
       SET cost_total = t.materials_total + t.extras_total + t.logistics_total,
           installation_cost = t.installation_total, wastage_pct = 0, overhead_pct = t.overhead_pct
     WHERE id = e.id RETURNING * INTO e;
  ELSE
    INSERT INTO public.estimations (boq_revision_id, cost_total, installation_cost, wastage_pct, overhead_pct, notes, created_by)
    VALUES (f.boq_revision_id, t.materials_total + t.extras_total + t.logistics_total,
            t.installation_total, 0, t.overhead_pct, 'Built from pricing file ' || f.id::text, u)
    RETURNING * INTO e;
  END IF;

  IF p.id IS NOT NULL THEN
    PERFORM set_config('pricing.building', p.id::text, true);
    UPDATE public.internal_prices
       SET proposed_price = t.total_selling, estimation_id = e.id, status = 'internal_price_proposed',
           below_floor_justification = NULL
     WHERE id = p.id RETURNING * INTO p;
    PERFORM set_config('pricing.building', '', true);
  ELSE
    INSERT INTO public.internal_prices (estimation_id, proposed_price, status, proposed_by, proposed_at)
    VALUES (e.id, t.total_selling, 'internal_price_proposed', u, now())
    RETURNING * INTO p;
  END IF;

  PERFORM public._pricing_file_link_price(f.id, e.id, p.id);

  SELECT * INTO t2 FROM public.pricing_selling_totals WHERE file_id = f.id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The file changed while the price was being built; try again. | تغيّر الملف أثناء بناء السعر؛ أعد المحاولة.' USING ERRCODE = 'P0001';
  END IF;
  IF t2.total_selling IS DISTINCT FROM t.total_selling OR t2.total_cost IS DISTINCT FROM t.total_cost
     OR t2.unpriced_lines > 0 OR t2.multi_quote_lines > 0 THEN
    RAISE EXCEPTION 'The file changed while the price was being built; try again. | تغيّر الملف أثناء بناء السعر؛ أعد المحاولة.' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.pricing_file_lines (file_id, boq_line_id, built_cost, built_selling_price, built_at, updated_by)
  SELECT g.file_id, g.boq_line_id, g.line_cost, g.selling_price, now(), u
    FROM public.pricing_selling_grid g WHERE g.file_id = f.id
  ON CONFLICT (file_id, boq_line_id) DO UPDATE
     SET built_cost = EXCLUDED.built_cost, built_selling_price = EXCLUDED.built_selling_price,
         built_at = EXCLUDED.built_at;

  UPDATE public.pricing_file_lines pl
     SET built_cost = NULL, built_selling_price = NULL, built_at = NULL
   WHERE pl.file_id = f.id
     AND NOT EXISTS (SELECT 1 FROM public.boq_lines bl WHERE bl.id = pl.boq_line_id AND bl.revision_id = f.boq_revision_id);

  IF (SELECT sum(pl.built_selling_price) FROM public.pricing_file_lines pl
        JOIN public.boq_lines bl ON bl.id = pl.boq_line_id
       WHERE pl.file_id = f.id AND bl.revision_id = f.boq_revision_id) IS DISTINCT FROM p.proposed_price THEN
    RAISE EXCEPTION 'The line prices do not add up to the price; try again. | أسعار البنود لا تساوي السعر؛ أعد المحاولة.' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after_value)
  VALUES (u, 'user', 'pricing_file.price_built', 'opportunity', f.opportunity_id,
          jsonb_build_object('file_id', f.id, 'internal_price_id', p.id, 'estimation_id', e.id,
                             'proposed_price', p.proposed_price, 'line_count', t.line_count));
  RETURN jsonb_build_object('internal_price_id', p.id, 'estimation_id', e.id,
                            'total_cost', t.total_cost, 'total_selling', t.total_selling,
                            'margin_pct', p.margin_percentage, 'floor_pct', t.floor_pct,
                            'below_floor', t.below_floor);
END $$;
REVOKE ALL ON FUNCTION public.pricing_file_build_price(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pricing_file_build_price(uuid) TO authenticated;

-- ---- 7. Notifications and the learning loop know the lane ---------------------
-- 20261111100000's trigger function (quote-check branch kept) with one early exit:
-- an express file's move into price review is the approver's own click, not news
-- for finance.
CREATE OR REPLACE FUNCTION public._pricing_notify_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE f public.pricing_files; o record; meta jsonb;
BEGIN
  IF NEW.to_state NOT IN ('price_review','selling_build','approved','needs_info','supplier_priced') THEN RETURN NEW; END IF;
  SELECT * INTO f FROM public.pricing_files WHERE id = NEW.file_id;
  IF f.lane = 'express' AND NEW.to_state IN ('price_review','selling_build') THEN RETURN NEW; END IF;   -- express
  SELECT op.id, op.owner_id, coalesce(op.project_code, op.project_name, 'Pricing file') AS code
    INTO o FROM public.opportunities op WHERE op.id = f.opportunity_id;
  meta := jsonb_build_object('pricing_file_id', f.id);

  IF NEW.to_state = 'supplier_priced' THEN
    PERFORM public.emit_notification_to_roles(ARRAY['estimation_manager','finance_manager']::public.app_role[],
      'pricing_quote_check', 'opportunity', o.id, o.code,
      public._pricing_quote_check_notice(f.id),
      'info', 'pricing_quote_check', 'pricing_quote_check:' || NEW.id, meta);
  ELSIF NEW.to_state = 'price_review' THEN
    PERFORM public.emit_notification_to_roles(ARRAY['finance_manager']::public.app_role[],
      'pricing_price_review', 'opportunity', o.id, o.code,
      'A selling price is waiting for your review. | سعر بيع بانتظار مراجعتك.',
      'attention', 'pricing_price_review', 'pricing_review:' || NEW.id, meta);
  ELSIF NEW.to_state = 'selling_build' AND NEW.from_state = 'price_review' THEN
    PERFORM public.emit_notification_to_roles(ARRAY['general_manager']::public.app_role[],
      'pricing_price_returned', 'opportunity', o.id, o.code,
      'Finance returned the selling price; the reason is on the file. | أرجعت المالية سعر البيع؛ السبب في الملف.',
      'attention', 'pricing_price_returned', 'pricing_returned:' || NEW.id, meta);
  ELSIF NEW.to_state = 'approved' THEN
    PERFORM public.emit_notification_to_roles(ARRAY['bd_manager']::public.app_role[],
      'pricing_price_approved', 'opportunity', o.id, o.code,
      'The selling price is approved; issue the quotation. | اعتُمد سعر البيع؛ أصدر عرض السعر.',
      'info', 'pricing_price_approved', 'pricing_approved_bd:' || NEW.id, meta);
    IF o.owner_id IS NOT NULL THEN
      PERFORM public.emit_notification(o.owner_id,
        'pricing_price_approved', 'opportunity', o.id, o.code,
        'The selling price for your deal is approved. | اعتُمد سعر البيع لصفقتك.',
        'info', 'pricing_price_approved', 'pricing_approved_rep:' || NEW.id, meta);
    END IF;
  ELSIF NEW.to_state = 'needs_info' AND o.owner_id IS NOT NULL THEN
    PERFORM public.emit_notification(o.owner_id,
      'pricing_needs_info', 'opportunity', o.id, o.code,
      'Pricing needs information from you before it can continue. | التسعير يحتاج معلومات منك ليكمل.',
      'attention', 'pricing_needs_info', 'pricing_needs_info:' || NEW.id, meta);
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public._pricing_notify_event() FROM PUBLIC, anon, authenticated;

-- 20261214130000's capture, with one more filter: a line the system priced and
-- nobody changed is not an observation (DECISIONS 2026-12-12: accepted
-- pre-fills must never become their own evidence). Lines a person typed are.
CREATE OR REPLACE FUNCTION public._price_book_capture_decision()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE f public.pricing_files;
BEGIN
  SELECT * INTO f FROM public.pricing_files WHERE internal_price_id = NEW.id;
  IF NOT FOUND OR f.boq_revision_id IS NULL THEN RETURN NULL; END IF;
  BEGIN
    INSERT INTO public.price_book_decisions (
      file_id, internal_price_id, boq_line_id, sign_type, family, quantity,
      supplier_unit_sar, selling_unit_sar, tenders,
      cost_low_sar, cost_mid_sar, cost_high_sar, selling_low_sar, selling_mid_sar, selling_high_sar)
    SELECT f.id, NEW.id, g.boq_line_id, g.sign_type, b.family, g.quantity,
           CASE WHEN g.quantity > 0 AND NOT g.currency_mismatch THEN round(g.materials / g.quantity, 2) END,
           CASE WHEN g.quantity > 0 THEN round(pl.built_selling_price / g.quantity, 2) END,
           coalesce(b.tenders, 0),
           b.cost_low_sar, b.cost_mid_sar, b.cost_high_sar, b.selling_low_sar, b.selling_mid_sar, b.selling_high_sar
      FROM public.pricing_selling_grid g
      LEFT JOIN public.pricing_file_lines pl ON pl.file_id = f.id AND pl.boq_line_id = g.boq_line_id
      LEFT JOIN public.pricing_express_lines el ON el.file_id = f.id AND el.boq_line_id = g.boq_line_id
      LEFT JOIN public.price_book_revision_bands(f.boq_revision_id) b ON b.boq_line_id = g.boq_line_id
     WHERE g.file_id = f.id
       AND el.price_source IS DISTINCT FROM 'agent_prefill'   -- express
    ON CONFLICT (internal_price_id, boq_line_id) DO NOTHING;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'price book decision not captured for price %: %', NEW.id, SQLERRM;
  END;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public._price_book_capture_decision() FROM PUBLIC, anon, authenticated;

-- ---- 8. Undo: leave the lane, or the BOQ changed ------------------------------
-- Shared by pricing_express_leave and the BOQ trigger. The agent quote is
-- cancelled (it stays on record), the system's typed selling prices are cleared,
-- the line table is emptied, and the file moves back explicitly.
CREATE OR REPLACE FUNCTION public._pricing_express_unwind(_file public.pricing_files, _to public.pricing_file_state,
                                                           _actor uuid, _reason text, _why text)
RETURNS public.pricing_files LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE f public.pricing_files := _file; qn int;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.pricing_file_transitions t
                  WHERE t.from_state = f.state AND t.to_state = _to AND t.who IN ('express','system')) THEN
    RAISE EXCEPTION 'Illegal pricing move % -> %. | انتقال غير مسموح في ملف التسعير.', f.state, _to;
  END IF;
  -- Any write to an agent_prefill row needs the agent flag (2026-12-12 guard), cancelling included.
  PERFORM set_config('phc.agent_prefill', 'on', true);
  PERFORM set_config('phc.pricing_supplier_entry', f.boq_revision_id::text, true);
  UPDATE public.supplier_quotes
     SET status = 'cancelled', cancel_reason = _reason
   WHERE boq_revision_id = f.boq_revision_id AND source = 'agent_prefill' AND status <> 'cancelled';
  GET DIAGNOSTICS qn = ROW_COUNT;
  PERFORM set_config('phc.pricing_supplier_entry', '', true);
  PERFORM set_config('phc.agent_prefill', '', true);
  -- Only what the system wrote: typed selling prices and the screen choice. Cost choices a pricer made stay.
  UPDATE public.pricing_file_lines SET selling_price = NULL, use_screen_price = NULL
   WHERE file_id = f.id AND built_at IS NULL;
  DELETE FROM public.pricing_express_lines WHERE file_id = f.id;
  UPDATE public.pricing_files SET lane = 'normal', express_started_by = NULL, express_started_at = NULL WHERE id = f.id RETURNING * INTO f;
  f := public._pricing_file_apply(f, _to, _actor, _reason);
  INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after_value)
  VALUES (_actor, CASE WHEN _actor IS NULL THEN 'system' ELSE 'user' END, 'pricing_file.express_left', 'opportunity', f.opportunity_id,
          jsonb_build_object('file_id', f.id, 'why', _why, 'to', _to, 'agent_quotes_cancelled', qn));
  RETURN f;
END $$;
REVOKE ALL ON FUNCTION public._pricing_express_unwind(public.pricing_files, public.pricing_file_state, uuid, text, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public._pricing_express_boq_replaced()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE f public.pricing_files;
BEGIN
  FOR f IN SELECT * FROM public.pricing_files
            WHERE boq_revision_id = NEW.id AND lane = 'express' AND state = 'selling_build' FOR UPDATE LOOP
    PERFORM public._pricing_express_unwind(f, 'package_review', auth.uid(),
      'The BOQ changed after the automatic price; review the package again. | تغيّرت الكميات بعد التسعير الآلي؛ راجع الباكيج من جديد.',
      'boq_replaced');
  END LOOP;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public._pricing_express_boq_replaced() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS boq_revisions_express_replaced ON public.boq_revisions;
CREATE TRIGGER boq_revisions_express_replaced AFTER UPDATE ON public.boq_revisions
  FOR EACH ROW WHEN ((NEW.superseded_by IS NOT NULL AND OLD.superseded_by IS NULL) OR (OLD.is_current AND NOT NEW.is_current))
  EXECUTE FUNCTION public._pricing_express_boq_replaced();

-- ---- 9. The functions the screens call ---------------------------------------
-- Start: freeze the BOQ, move to the selling build, write the system's proposal.
CREATE OR REPLACE FUNCTION public.pricing_express_start(_file_id uuid, _status text DEFAULT 'verified')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); f public.pricing_files; q public.supplier_quotes; r record;
        sys constant uuid := '00000000-0000-4000-8000-00000e2ee551';
        n int := 0; n_ev int := 0; n_sell int := 0; cap numeric;
BEGIN
  IF NOT (coalesce(public.is_pricer(u), false) AND coalesce(public.can_read_commercial_cost(u), false)) THEN
    RAISE EXCEPTION 'Only estimation or finance start the automatic price. | التسعير الآلي يبدأه التقدير أو المالية.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO f FROM public.pricing_files WHERE id = _file_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown pricing file. | ملف التسعير غير موجود.' USING ERRCODE = '23514'; END IF;
  IF f.state <> 'package_review' THEN
    RAISE EXCEPTION 'The automatic price starts from package review. | يبدأ التسعير الآلي من دراسة الباكيج.' USING ERRCODE = 'P0001';
  END IF;
  IF f.internal_price_id IS NOT NULL THEN
    RAISE EXCEPTION 'This file already had a price; a new round uses the normal path. | لهذا الملف سعر سابق؛ الجولة الجديدة بالمسار العادي.' USING ERRCODE = 'P0001';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.pricing_file_transitions t
                  WHERE t.from_state = 'boq_frozen' AND t.to_state = 'selling_build' AND t.who = 'express') THEN
    RAISE EXCEPTION 'Illegal pricing move boq_frozen -> selling_build. | انتقال غير مسموح في ملف التسعير.';
  END IF;
  -- The BOQ is frozen and the file moves to boq_frozen exactly as on the normal path.
  PERFORM public.pricing_file_freeze_boq(_file_id, _status, 'Automatic price');
  SELECT * INTO f FROM public.pricing_files WHERE id = _file_id FOR UPDATE;
  UPDATE public.pricing_files SET lane = 'express', express_started_by = u, express_started_at = now()
   WHERE id = f.id RETURNING * INTO f;
  f := public._pricing_file_apply(f, 'selling_build', u, 'Automatic price from the price book');

  -- The system's proposal: one agent quote on the price-book vendor, a line for every BOQ line.
  PERFORM set_config('phc.agent_prefill', 'on', true);
  PERFORM set_config('phc.pricing_supplier_entry', f.boq_revision_id::text, true);
  INSERT INTO public.supplier_quotes (boq_revision_id, vendor_id, status, response_received_at, currency, notes,
                                      created_by, source)
  VALUES (f.boq_revision_id, sys, 'responses_received', now(), 'SAR',
          'Proposed from the price book by the system; not a supplier quote.', u, 'agent_prefill')
  RETURNING * INTO q;

  FOR r IN
    SELECT b.*, bl.quantity, bl.has_screen
      FROM public.price_book_revision_bands(f.boq_revision_id) b
      JOIN public.boq_lines bl ON bl.id = b.boq_line_id
  LOOP
    DECLARE ev boolean := r.tenders > 0 AND coalesce(r.cost_mid_sar, 0) > 0;
            sv boolean := coalesce(r.selling_tenders, 0) > 0 AND coalesce(r.selling_mid_sar, 0) > 0 AND r.quantity > 0
                          AND round(r.selling_mid_sar * r.quantity, 2) > 0;
    BEGIN
      INSERT INTO public.supplier_quote_lines (supplier_quote_id, boq_line_id, unit_cost, quantity, line_cost)
      VALUES (q.id, r.boq_line_id, CASE WHEN ev THEN round(r.cost_mid_sar, 2) END, r.quantity,
              CASE WHEN ev THEN round(round(r.cost_mid_sar, 2) * r.quantity, 2) END);
      INSERT INTO public.pricing_express_lines (file_id, boq_line_id, price_source, unit_cost_sar, family, tenders, newest_year,
                                                cost_low_sar, cost_mid_sar, cost_high_sar, selling_tenders, selling_mid_sar,
                                                selling_from_book)
      VALUES (f.id, r.boq_line_id, CASE WHEN ev THEN 'agent_prefill' END, CASE WHEN ev THEN round(r.cost_mid_sar, 2) END,
              r.family, r.tenders, r.newest_year, r.cost_low_sar, r.cost_mid_sar, r.cost_high_sar,
              coalesce(r.selling_tenders, 0), r.selling_mid_sar, sv);
      -- The historical selling mid is the line's selling price when the book has one; otherwise the
      -- grid's own rule (cost / (1 - default margin)) applies. A with-screen price is never invented.
      INSERT INTO public.pricing_file_lines (file_id, boq_line_id, selling_price, use_screen_price, updated_by)
      VALUES (f.id, r.boq_line_id, CASE WHEN sv THEN round(r.selling_mid_sar * r.quantity, 2) END,
              CASE WHEN r.has_screen THEN false END, u)
      ON CONFLICT (file_id, boq_line_id) DO UPDATE
         SET selling_price = EXCLUDED.selling_price, use_screen_price = EXCLUDED.use_screen_price;
      n := n + 1;
      IF ev THEN n_ev := n_ev + 1; END IF;
      IF sv THEN n_sell := n_sell + 1; END IF;
    END;
  END LOOP;
  PERFORM set_config('phc.agent_prefill', '', true);
  PERFORM set_config('phc.pricing_supplier_entry', '', true);
  IF n = 0 THEN
    RAISE EXCEPTION 'The BOQ has no lines to price. | لا توجد بنود للتسعير.' USING ERRCODE = 'P0001';
  END IF;

  SELECT value INTO cap FROM public.logistics_rates WHERE key = 'express_max_file_value_sar';
  -- Counts only: platform admins read audit_log and are not cost readers.
  INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after_value)
  VALUES (u, 'user', 'pricing_file.express_built', 'opportunity', f.opportunity_id,
          jsonb_build_object('file_id', f.id, 'lines', n, 'lines_with_evidence', n_ev, 'lines_without_evidence', n - n_ev,
                             'lines_selling_from_book', n_sell, 'figure_set_agent', 'express_pricer', 'cap_sar', cap));
  SELECT * INTO f FROM public.pricing_files WHERE id = _file_id;
  RETURN to_jsonb(f) || jsonb_build_object('lines', n, 'lines_with_evidence', n_ev);
END $$;
REVOKE ALL ON FUNCTION public.pricing_express_start(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pricing_express_start(uuid, text) TO authenticated;

-- Type a line's cost (a line the book had no evidence for, or one the pricer corrects).
CREATE OR REPLACE FUNCTION public.pricing_express_set_cost(_file_id uuid, _boq_line_id uuid, _unit_cost numeric)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); f public.pricing_files; qty numeric; had text; n_upd int;
BEGIN
  IF NOT (coalesce(public.is_pricer(u), false) AND coalesce(public.can_read_commercial_cost(u), false)) THEN
    RAISE EXCEPTION 'Only estimation or finance type a cost. | إدخال التكلفة للتقدير أو المالية.' USING ERRCODE = '42501';
  END IF;
  IF _unit_cost IS NULL OR _unit_cost < 0 OR _unit_cost >= 1000000000000 THEN
    RAISE EXCEPTION 'A cost is a number from 0 to under 1,000,000,000,000. | التكلفة رقم من صفر إلى أقل من تريليون.' USING ERRCODE = '23514';
  END IF;
  SELECT * INTO f FROM public.pricing_files WHERE id = _file_id FOR UPDATE;
  IF NOT FOUND OR f.lane <> 'express' OR f.state <> 'selling_build' THEN
    RAISE EXCEPTION 'Costs are typed while the automatic price is open. | تُدخل التكلفة والتسعير الآلي مفتوح.' USING ERRCODE = 'P0001';
  END IF;
  SELECT l.quantity, x.price_source INTO qty, had
    FROM public.boq_lines l JOIN public.pricing_express_lines x ON x.boq_line_id = l.id AND x.file_id = f.id
   WHERE l.id = _boq_line_id AND l.revision_id = f.boq_revision_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'That line is not in this file''s BOQ. | هذا البند ليس في كميات هذا الملف.' USING ERRCODE = '23514';
  END IF;
  PERFORM set_config('phc.pricing_supplier_entry', f.boq_revision_id::text, true);
  UPDATE public.supplier_quote_lines l
     SET unit_cost = round(_unit_cost, 2), line_cost = round(round(_unit_cost, 2) * qty, 2)
    FROM public.supplier_quotes q
   WHERE l.supplier_quote_id = q.id AND q.boq_revision_id = f.boq_revision_id AND q.source = 'agent_prefill'
     AND q.status <> 'cancelled' AND l.boq_line_id = _boq_line_id;
  GET DIAGNOSTICS n_upd = ROW_COUNT;
  PERFORM set_config('phc.pricing_supplier_entry', '', true);
  IF n_upd = 0 THEN
    RAISE EXCEPTION 'The automatic price has no line for this item; start it again. | لا بند لهذا الصنف في التسعير الآلي.' USING ERRCODE = 'P0001';
  END IF;
  UPDATE public.pricing_express_lines
     SET price_source = 'human', unit_cost_sar = round(_unit_cost, 2), typed_by = u, typed_at = now()
   WHERE file_id = f.id AND boq_line_id = _boq_line_id;
  -- No value: platform admins read audit_log and are not cost readers.
  INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after_value)
  VALUES (u, 'user', 'pricing_file.express_cost_typed', 'opportunity', f.opportunity_id,
          jsonb_build_object('file_id', f.id, 'boq_line_id', _boq_line_id, 'replaced', had));
  RETURN jsonb_build_object('file_id', f.id, 'boq_line_id', _boq_line_id, 'price_source', 'human');
END $$;
REVOKE ALL ON FUNCTION public.pricing_express_set_cost(uuid, uuid, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pricing_express_set_cost(uuid, uuid, numeric) TO authenticated;

-- Leave the lane: back to the frozen BOQ, ready for the supplier round.
CREATE OR REPLACE FUNCTION public.pricing_express_leave(_file_id uuid, _reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); f public.pricing_files; r text := nullif(btrim(_reason), '');
BEGIN
  IF NOT coalesce(public.is_pricer(u), false) THEN
    RAISE EXCEPTION 'Only estimation or finance leave the automatic price. | ترك التسعير الآلي للتقدير أو المالية.' USING ERRCODE = '42501';
  END IF;
  IF r IS NULL THEN
    RAISE EXCEPTION 'Say why this file leaves the automatic price. | اذكر سبب ترك التسعير الآلي.' USING ERRCODE = '23514';
  END IF;
  SELECT * INTO f FROM public.pricing_files WHERE id = _file_id FOR UPDATE;
  IF NOT FOUND OR f.lane <> 'express' OR f.state <> 'selling_build' OR f.internal_price_id IS NOT NULL THEN
    RAISE EXCEPTION 'Only a file in the automatic price, before approval, can leave it. | يغادر الملف التسعير الآلي قبل الاعتماد فقط.' USING ERRCODE = 'P0001';
  END IF;
  f := public._pricing_express_unwind(f, 'boq_frozen', u, r, 'user');
  RETURN to_jsonb(f);
END $$;
REVOKE ALL ON FUNCTION public.pricing_express_leave(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pricing_express_leave(uuid, text) TO authenticated;

-- Approve: build the price (the system is its author), propose it, and approve it
-- as finance, in one transaction, so nothing can change between what the approver
-- saw (the expected totals) and what is approved.
CREATE OR REPLACE FUNCTION public.pricing_express_approve(_file_id uuid, _expected_total numeric, _expected_cost numeric,
                                                           _justification text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); f public.pricing_files; b jsonb; pid uuid; cap numeric; j text := nullif(btrim(_justification), '');
        no_cost int; n int; n_typed int; below boolean;
BEGIN
  IF NOT (coalesce(public.is_pricer(u), false) AND public._pricing_is_finance_manager(u)
          AND coalesce(public.can_read_commercial_cost(u), false)) THEN
    RAISE EXCEPTION 'Finance approves the automatic price. | اعتماد التسعير الآلي للمالية.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO f FROM public.pricing_files WHERE id = _file_id;
  IF NOT FOUND OR f.lane <> 'express' OR f.state <> 'selling_build' OR f.internal_price_id IS NOT NULL THEN
    RAISE EXCEPTION 'There is no automatic price waiting for approval on this file. | لا يوجد تسعير آلي بانتظار الاعتماد في هذا الملف.' USING ERRCODE = 'P0001';
  END IF;
  SELECT count(*) FILTER (WHERE x.price_source IS NULL), count(*), count(*) FILTER (WHERE x.price_source = 'human')
    INTO no_cost, n, n_typed
    FROM public.pricing_express_lines x WHERE x.file_id = f.id;
  IF no_cost > 0 THEN
    RAISE EXCEPTION '% line(s) have no cost: the price book has no evidence for them, type the cost. | % بند بلا تكلفة: لا يوجد دليل في سجل الأسعار، أدخل التكلفة.', no_cost, no_cost
      USING ERRCODE = 'P0001';
  END IF;
  IF public._pricing_price_has_open_extras_for_file(f.id) THEN
    RAISE EXCEPTION 'Accept or dismiss every suggested item first. | اقبل أو ارفض كل بند مقترح أولاً.' USING ERRCODE = 'P0001';
  END IF;

  PERFORM set_config('pricing.express', f.id::text, true);
  b := public.pricing_file_build_price(f.id);
  PERFORM set_config('pricing.express', '', true);
  pid := (b->>'internal_price_id')::uuid;

  IF (b->>'total_selling')::numeric IS DISTINCT FROM _expected_total
     OR (b->>'total_cost')::numeric IS DISTINCT FROM _expected_cost THEN
    RAISE EXCEPTION 'The price changed since you looked (now %, cost %); look again. | تغيّر السعر منذ اطلاعك (الآن %، التكلفة %)؛ راجعه من جديد.',
      b->>'total_selling', b->>'total_cost', b->>'total_selling', b->>'total_cost' USING ERRCODE = 'P0001';
  END IF;
  SELECT value INTO cap FROM public.logistics_rates WHERE key = 'express_max_file_value_sar';
  IF cap IS NOT NULL AND (b->>'total_selling')::numeric > cap THEN
    RAISE EXCEPTION 'This file is above the automatic price limit (%); use the normal path. | الملف فوق حد التسعير الآلي (%)؛ استخدم المسار العادي.', cap, cap
      USING ERRCODE = 'P0001';
  END IF;
  below := coalesce((b->>'below_floor')::boolean, false);
  IF below AND j IS NULL THEN
    RAISE EXCEPTION 'The margin is below the floor of % percent; write why this price is worth taking. | الهامش أقل من الحد الأدنى %؛ اكتب لماذا يستحق هذا السعر.', b->>'floor_pct', b->>'floor_pct'
      USING ERRCODE = 'check_violation';
  END IF;

  -- The system is the figure's author, whoever clicked: the flag lets the guard stamp it,
  -- propose it for a pricer, and keep the approver's justification out of the authorship.
  PERFORM set_config('pricing.express_price', pid::text, true);
  UPDATE public.internal_prices SET figure_set_agent = 'express_pricer' WHERE id = pid;
  PERFORM set_config('pricing.proposing', pid::text, true);
  UPDATE public.internal_prices SET status = 'gm_pending', below_floor_justification = CASE WHEN below THEN j END WHERE id = pid;
  PERFORM set_config('pricing.proposing', '', true);
  PERFORM set_config('pricing.express_price', '', true);
  -- The guard decides whether this approver may approve this figure.
  UPDATE public.internal_prices SET status = 'gm_approved' WHERE id = pid;

  INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after_value)
  VALUES (u, 'user', 'pricing_file.express_approved', 'opportunity', f.opportunity_id,
          jsonb_build_object('file_id', f.id, 'internal_price_id', pid, 'figure_set_agent', 'express_pricer',
                             'lines', n, 'lines_from_book', n - n_typed, 'lines_typed_by_approver', n_typed,
                             'total_selling', _expected_total, 'below_floor_justified', below));
  SELECT * INTO f FROM public.pricing_files WHERE id = _file_id;
  RETURN to_jsonb(f);
END $$;
REVOKE ALL ON FUNCTION public.pricing_express_approve(uuid, numeric, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pricing_express_approve(uuid, numeric, numeric, text) TO authenticated;

-- Open suggested extras on a file (the price-level check in the guard needs a price; this is the same fact before one exists).
CREATE OR REPLACE FUNCTION public._pricing_price_has_open_extras_for_file(_file_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.pricing_file_extras x WHERE x.file_id = _file_id AND x.status = 'suggested');
$$;
REVOKE ALL ON FUNCTION public._pricing_price_has_open_extras_for_file(uuid) FROM PUBLIC, anon, authenticated;
