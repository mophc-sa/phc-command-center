-- =============================================================================
-- Price memory, stage 1: price provenance ("`price_source` live from day 1").
--
-- The design (docs/superpowers/specs/2026-12-12-price-memory-design.md §7.1)
-- asked for a new `price_source` column with the values
-- `supplier_quote | human | agent_prefill`, stamped from the session and never
-- from the payload. Two of those three already exist, and have since PR 3 of
-- the pricing loop: `supplier_quotes.source IN ('internal','portal','on_behalf')`
-- — `portal` is the supplier's own first-hand submission, `on_behalf` is a
-- pricer keying the supplier's prices with the supplier's file attached, and
-- `internal` is typed by estimation. So the design's `supplier_quote` is
-- (portal, on_behalf) and its `human` is `internal`. A second provenance
-- column beside that one would be two sources of truth for one fact.
--
-- This migration therefore adds only what is missing: the fourth value, and
-- the guards that make it trustworthy. Nothing writes `agent_prefill` yet —
-- the pre-fill path is stage 5. It exists now because the point of "live from
-- day 1" is that by the time a pre-fill is written, the history it learns from
-- is already partitioned, and no row can be back-dated into the clean side.
--
-- WHY THE GUARDS MATTER MORE THAN THE COLUMN (design §7.1, the
-- self-confirming underprice): accepted auto-prices that re-enter the evidence
-- pool become their own justification. Margin still looks healthy, because it
-- is computed against historical cost; the win rate rises, because PHC is
-- cheap. It reads as success for months. The only defence is that an agent
-- row can never be mistaken for a human or supplier row — so:
--
--   1. `authenticated` holds INSERT/UPDATE on supplier_quotes, so a CHECK
--      alone would let any pricer claim `agent_prefill`, or — far worse —
--      flip an agent row to `internal` and launder it into evidence.
--   2. `agent_prefill` is admitted only behind a transaction-local flag set by
--      a SECURITY DEFINER function whose helper is revoked from
--      `authenticated`: the same pattern `_pricing_supplier_entry_open()`
--      already uses for writes against a frozen revision. The flag alone opens
--      nothing and a direct table write never sets it.
--   3. `source` becomes immutable after INSERT. It is never updated anywhere
--      in the codebase today (entry on behalf supersedes the quote rather than
--      overwriting it, so the supplier's own row stays on record), so this
--      costs nothing and closes the laundering path in both directions.
--
-- Additive: one CHECK widened, one helper, one guard extended. No column
-- dropped, no row rewritten.
--
-- NOT APPLIED REMOTELY. Local/CI only until explicitly approved.
-- =============================================================================

-- ---- 1. The fourth provenance value ----------------------------------------
ALTER TABLE public.supplier_quotes DROP CONSTRAINT IF EXISTS supplier_quotes_source_check;
ALTER TABLE public.supplier_quotes
  ADD CONSTRAINT supplier_quotes_source_check
  CHECK (source IN ('internal','portal','on_behalf','agent_prefill'));

COMMENT ON COLUMN public.supplier_quotes.source IS
  'Price provenance (price-memory design §7.1). internal = typed by estimation (the design''s '
  '"human"); portal = the supplier submitted it; on_behalf = a pricer entered the supplier''s '
  'prices (portal + on_behalf are the design''s "supplier_quote"); agent_prefill = proposed from '
  'the price book, admitted only via pricing_agent_prefill_open(). Immutable after insert. The '
  'price-book evidence view must exclude agent_prefill.';

-- ---- 2. The gate for the agent path ----------------------------------------
-- Mirrors _pricing_supplier_entry_open(): transaction-local, revoked from
-- authenticated, so only a SECURITY DEFINER function can open it.
CREATE OR REPLACE FUNCTION public._price_source_agent_open()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(current_setting('phc.agent_prefill', true), '') = 'on';
$$;
REVOKE ALL ON FUNCTION public._price_source_agent_open() FROM PUBLIC, anon, authenticated;

COMMENT ON FUNCTION public._price_source_agent_open() IS
  'True only inside a transaction that opened the agent pre-fill flag. Revoked from authenticated '
  'so a direct table write can never reach it (same pattern as _pricing_supplier_entry_open).';

-- ---- 3. Enforce it in the existing guard -----------------------------------
-- 20261104160000's trigger, with the two source rules appended. Everything
-- above the new block is that function verbatim.
CREATE OR REPLACE FUNCTION public.supplier_quote_guard()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE _boq_ccy CHAR(3); _rev UUID; _propagating BOOLEAN; _entry BOOLEAN; _agent BOOLEAN;
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Supplier quotes cannot be deleted — supersede or cancel instead. | لا تُحذف عروض المورّدين.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  _rev := NEW.boq_revision_id;
  -- Set only by propagate_freeze_to_supplier_quotes(), transaction-local.
  _propagating := coalesce(current_setting('phc.freezing_boq_revision', true), '') = 'on';
  -- Set only by pricing_enter_supplier_quote(), for one revision, while its file is at the supplier.
  -- The helper is revoked from authenticated, and Postgres checks a function's ACL when the
  -- expression is initialised, so it is only reached inside this IF: a direct write has an
  -- empty flag and never calls it (Phase 7B then behaves exactly as before).
  _entry := false;
  IF coalesce(current_setting('phc.pricing_supplier_entry', true), '') <> '' THEN
    _entry := public._pricing_supplier_entry_open(_rev);
  END IF;

  -- ---- price-memory stage 1: provenance ------------------------------------
  -- Same shape as _entry above, and for the same reason: the ACL on a revoked
  -- function is checked when the statement holding the call is initialised, not
  -- when the call is reached. Folding this into one boolean expression makes
  -- EVERY insert fail with "permission denied for function" — the first version
  -- of this migration did exactly that and the test caught it. The flag test
  -- must be its own statement so a client with an empty flag never plans the call.
  _agent := false;
  IF coalesce(current_setting('phc.agent_prefill', true), '') <> '' THEN
    _agent := public._price_source_agent_open();
  END IF;

  -- A client may not claim the agent's provenance.
  IF NEW.source = 'agent_prefill' AND NOT _agent THEN
    RAISE EXCEPTION 'agent_prefill is set by the pre-fill path, not on the quote. | مصدر السعر الآلي يضعه مسار الاقتراح لا العرض.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  -- Immutable after insert, in both directions: this is what stops an agent
  -- row being relabelled as human evidence (design §7.1).
  IF TG_OP = 'UPDATE' AND NEW.source IS DISTINCT FROM OLD.source THEN
    RAISE EXCEPTION 'A quote''s price source cannot change; supersede the quote instead. | مصدر سعر العرض لا يُغيَّر؛ استبدل العرض.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  -- --------------------------------------------------------------------------

  IF NOT _propagating AND (
       NEW.frozen_at IS DISTINCT FROM (CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE OLD.frozen_at END)
    OR NEW.frozen_by IS DISTINCT FROM (CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE OLD.frozen_by END)) THEN
    RAISE EXCEPTION 'frozen_at/frozen_by are set by freezing the BOQ revision, not on the quote. | التجميد يتم على مراجعة الـBOQ.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  -- A frozen BOQ revision freezes everything priced against it.
  IF NOT _propagating AND NOT _entry AND public.boq_revision_is_frozen(_rev) THEN
    RAISE EXCEPTION 'The BOQ revision is frozen; its supplier quotes cannot change. | مراجعة الـBOQ مجمّدة.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  SELECT b.currency INTO _boq_ccy
    FROM public.boq_revisions r JOIN public.boqs b ON b.id = r.boq_id
   WHERE r.id = _rev;
  IF _boq_ccy IS NOT NULL AND NEW.currency <> _boq_ccy THEN
    RAISE EXCEPTION 'Supplier quote currency % does not match the BOQ currency % — conversion is not performed. | عملة عرض المورّد لا تطابق عملة الـBOQ.',
      NEW.currency, _boq_ccy USING ERRCODE = 'check_violation';
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END; $$;
