-- =============================================================================
-- Price memory, stage 1 part 2: the intake gate's four missing pieces.
--
-- WHAT WAS ALREADY HERE. The design asked for an intake gate — defect enum,
-- owner, due date, escalation on no reply, a three-way output. Phase 2 built
-- most of it in 20260818090000: has_boq/has_drawings/has_specs, review_state
-- with `need_information`, info_required_items / info_comment /
-- info_responsible_id / info_due_date / resubmit_count, an authority trigger
-- that refuses a decision without a reason, and a resubmit loop the requester
-- drives. `missingIntakeFields()` in src/lib/intake-assessment.ts has been
-- computing the missing-item list deterministically all along.
--
-- So this migration does not build a gate. It closes the four gaps that stage 0
-- of the price-memory work showed matter, and nothing else.
--
-- 1. THE CAUSES WERE NOT COUNTABLE. `info_required_items` is free text, typed
--    one item per line. Stage 1's own kill criterion is "the gate is overridden
--    on >50% of flags over four weeks ⇒ make it advisory", and that cannot be
--    measured from prose. `info_causes` records the same keys
--    `missingIntakeFields()` already emits, so the vocabulary is the one the UI
--    computes rather than a second one invented here. The free text stays: it
--    carries the detail ("the structural drawings only"), which a key cannot.
--
--    The design listed the enum as (no_boq, no_drawings, internal_gap,
--    declined_commercial). Two of those four are not causes:
--      * `no_boq`/`no_drawings` ARE causes — here, `boq` and `drawings`.
--      * `internal_gap` ("ولم يتم الرد") is an OUTCOME, and from today it is
--        derived, not typed: it is exactly what rule 14 below detects.
--      * `declined_commercial` is also an outcome and already modelled —
--        review_state = 'rejected' with its mandatory reject_reason.
--    Recording outcomes as causes would have made the override count wrong in
--    the direction that flatters the gate.
--
-- 2. THE OUTPUT WAS TWO-WAY, NOT THREE. The three pack columns were
--    `boolean NOT NULL DEFAULT false`, so "the client did not send a BOQ" and
--    "nobody has looked yet" were the same row. They are not the same thing:
--    the first is a fact to act on, the second is work not done. Rows created
--    by the info-mailbox ingest got `false` without anyone checking, which
--    reads as a positive statement about the client's package. They become
--    nullable with NULL = not verified. Existing `false` rows keep their
--    meaning — they were set by a person ticking the intake form. The UI
--    already compares `=== true`, so nothing starts lying in the meantime.
--
-- 3. NOTHING WATCHED THE DUE DATE. See rule 14.
--
-- 4. THERE WAS NO WAY TO PRICE PAST A GAP ON THE RECORD. Stage 0 found
--    FA25135 priced five lines with `missing drawings - our rate depended on
--    standared`, and OM25082 priced per unit of each type because no BOQ ever
--    came. PHC's real practice includes proceeding on a stated assumption — so
--    the gate needs that third outcome rather than pretending the choice is
--    only proceed-or-block. `pricing_assumption` carries it, and approving
--    without a BOQ now requires it. Only without a BOQ: drawings and specs are
--    missing on most tenders, and demanding a sentence on every approval would
--    be the friction that gets the gate switched to advisory within a month.
--
-- Additive: three columns, three NOT NULLs dropped, one trigger extended, one
-- rule appended to the automation function. No row rewritten.
--
-- NOT APPLIED REMOTELY. Local/CI only until explicitly approved.
-- =============================================================================

-- ---- 1. Countable causes, in the vocabulary the UI already computes --------
ALTER TABLE public.inbox_items
  ADD COLUMN IF NOT EXISTS info_causes text[] NOT NULL DEFAULT '{}'::text[];

ALTER TABLE public.inbox_items DROP CONSTRAINT IF EXISTS inbox_items_info_causes_known;
ALTER TABLE public.inbox_items
  ADD CONSTRAINT inbox_items_info_causes_known
  CHECK (info_causes <@ ARRAY[
    -- the pack: what the client was asked to send
    'boq','drawings','specs',
    -- the record: what the request itself is missing
    'project','client','request_type','contact','deadline','location','scope',
    'sales_owner','owner_entity','main_contractor'
  ]::text[]);

COMMENT ON COLUMN public.inbox_items.info_causes IS
  'Why information was requested, as the keys missingIntakeFields() emits (src/lib/intake-assessment.ts). '
  'Countable, unlike info_required_items, which keeps the reviewer''s own wording. Kept after approval: '
  'the price book needs to know a tender was priced with a gap open. internal_gap is NOT here — it is '
  'derived from an overdue request with no reply (run_sales_automations rule 14); declined_commercial '
  'is review_state = rejected.';

-- ---- 2. Three-way: found / not found / not verified ------------------------
ALTER TABLE public.inbox_items
  ALTER COLUMN has_boq      DROP NOT NULL,
  ALTER COLUMN has_drawings DROP NOT NULL,
  ALTER COLUMN has_specs    DROP NOT NULL;
ALTER TABLE public.inbox_items
  ALTER COLUMN has_boq      SET DEFAULT NULL,
  ALTER COLUMN has_drawings SET DEFAULT NULL,
  ALTER COLUMN has_specs    SET DEFAULT NULL;

COMMENT ON COLUMN public.inbox_items.has_boq IS
  'true = received, false = the client did not send it, NULL = not verified yet. The NULL case exists '
  'because an ingested request has had nobody look at it: before this it defaulted to false, which '
  'stated something about the client''s package that nobody had checked.';

-- ---- 3. Pricing past a gap, on the record ---------------------------------
ALTER TABLE public.inbox_items
  ADD COLUMN IF NOT EXISTS pricing_assumption text;

COMMENT ON COLUMN public.inbox_items.pricing_assumption IS
  'The third gate outcome: approved for pricing with a gap still open, on a stated assumption — '
  'PHC''s own recorded practice (FA25135 "our rate depended on standared"; OM25082 priced per unit of '
  'each type with no BOQ). Required when approving with has_boq not true. A price produced under an '
  'assumption is an assumption, not an observation, and the price book must not count it as evidence.';

-- ---- 4. The gate itself: Phase 2's trigger, with the two new rules ---------
-- Everything except the marked block is 20260818090000's function verbatim.
CREATE OR REPLACE FUNCTION public.protect_intake_review()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
BEGIN
  IF NEW.review_state IS NOT DISTINCT FROM OLD.review_state THEN
    RETURN NEW;
  END IF;

  -- Resubmission is the one transition the REQUESTER drives, not the reviewer:
  -- need_information -> pending_review puts the request back in the queue.
  -- This is checked BEFORE the reviewer gate on purpose. Gating it would mean
  -- the salesperson who was asked for the missing BOQ could not hand it back
  -- without a manager doing it for them — which defeats the loop.
  IF OLD.review_state = 'need_information' AND NEW.review_state = 'pending_review' THEN
    NEW.resubmitted_at := now();
    NEW.resubmit_count := COALESCE(OLD.resubmit_count, 0) + 1;
    RETURN NEW;
  END IF;

  -- Every other state change is a review decision and needs the authority.
  -- auth.uid() IS NULL means a service-role/backend caller (the import
  -- pipeline, seeds). Those already bypass RLS; this guard is about
  -- authenticated end users, matching protect_rfq_estimated_value().
  IF _uid IS NOT NULL AND NOT public.can_review_intake(_uid) THEN
    RAISE EXCEPTION 'Only a Sales Manager or BD Manager may decide an intake review';
  END IF;

  IF NEW.review_state = 'rejected' AND COALESCE(btrim(NEW.reject_reason), '') = '' THEN
    RAISE EXCEPTION 'A rejected request must carry a reason';
  END IF;

  IF NEW.review_state = 'need_information'
     AND COALESCE(array_length(NEW.info_causes, 1), 0) = 0
     AND COALESCE(array_length(NEW.info_required_items, 1), 0) = 0
     AND COALESCE(btrim(NEW.info_comment), '') = '' THEN
    RAISE EXCEPTION 'Need Information requires the missing items or a comment';
  END IF;

  -- ---- price-memory stage 1 -------------------------------------------------
  -- The third outcome, made explicit. Approving with no BOQ is allowed — it is
  -- what PHC already does — but the assumption the price will rest on has to be
  -- written down, because the price book must be able to tell an assumption
  -- from an observation years later. Only has_boq: see the migration header for
  -- why drawings and specs do not gate.
  IF NEW.review_state = 'approved_for_pricing'
     AND NEW.has_boq IS NOT TRUE
     AND COALESCE(btrim(NEW.pricing_assumption), '') = '' THEN
    RAISE EXCEPTION 'Approving without a BOQ needs the pricing assumption on the record (e.g. a unit rate per sign type). | الاعتماد بلا جدول كميات يحتاج تسجيل الافتراض (مثلًا سعر الحبة من كل نوع).'
      USING ERRCODE = 'check_violation';
  END IF;
  -- --------------------------------------------------------------------------

  NEW.reviewed_by := _uid;
  NEW.reviewed_at := now();
  RETURN NEW;
END;
$$;

-- ---- 5. The automation function, with rule 14 appended --------------------
-- 20261116150000's definition verbatim, plus one rule before the notify step.
CREATE OR REPLACE FUNCTION public.run_sales_automations(_trigger text DEFAULT 'cron'::text)
 RETURNS TABLE(run_id uuid, raised integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _run_id    UUID;
  _raised    INT := 0;
  _notified  INT := 0;
  _n       INT;
  _today   DATE := public.riyadh_date(now());  -- 20261116150000: Riyadh, not the server's UTC day
BEGIN
  INSERT INTO public.automation_runs (trigger) VALUES (_trigger) RETURNING id INTO _run_id;
  -- 1. RFQ unassigned for 24h.
  INSERT INTO public.opportunity_flags
    (linked_record_type, linked_record_id, flag_kind, action_type, queue_action_type,
     condition_key, reason, recommended_action, priority, status, ai_generated)
  SELECT 'rfq', r.id, 'action_required', 'follow_up_required', 'rfq_review_needed',
         'unassigned', 'RFQ unassigned for 24h',
         'Assign a sales owner to this RFQ.', 'A', 'open', true
    FROM public.rfqs r
   WHERE r.sales_owner_id IS NULL AND r.status = 'open'
     AND r.created_at < now() - INTERVAL '1 day'
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS _n = ROW_COUNT; _raised := _raised + _n;
  -- 2. Verbally awarded >14d with no contract.
  INSERT INTO public.opportunity_flags
    (linked_record_type, linked_record_id, flag_kind, risk_flag, queue_action_type,
     condition_key, reason, recommended_action, action_owner_id, priority, status, ai_generated)
  SELECT 'opportunity', o.id, 'risk', 'contract_pending', 'contract_evidence_missing',
         'verbal_no_contract:' || COALESCE(o.verbal_award_date::text, '-'),
         'Verbally awarded >14d without contract',
         'Follow up on the contract and record it once received.',
         o.owner_id, 'A', 'open', true
    FROM public.opportunities o
   WHERE o.sales_stage = 'verbally_awarded' AND o.verbal_award_date < _today - 14
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS _n = ROW_COUNT; _raised := _raised + _n;
  -- 3. Verbal award with no evidence after 3d.
  INSERT INTO public.opportunity_flags
    (linked_record_type, linked_record_id, flag_kind, risk_flag, queue_action_type,
     condition_key, reason, recommended_action, action_owner_id, priority, status, ai_generated)
  SELECT 'opportunity', o.id, 'risk', 'contract_pending', 'contract_evidence_missing',
         'verbal_no_evidence:' || COALESCE(o.verbal_award_date::text, '-'),
         'Verbal award recorded without evidence',
         'Upload verbal award evidence (email, letter, or call note).',
         o.owner_id, 'A', 'open', true
    FROM public.opportunities o
   WHERE o.sales_stage = 'verbally_awarded' AND o.verbal_award_evidence IS NULL
     AND o.verbal_award_date < _today - 3
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS _n = ROW_COUNT; _raised := _raised + _n;
  -- 4. Contract stage with no reference number.
  INSERT INTO public.opportunity_flags
    (linked_record_type, linked_record_id, flag_kind, queue_action_type,
     condition_key, reason, recommended_action, action_owner_id, priority, status, ai_generated)
  SELECT 'opportunity', o.id, 'action_required', 'contract_evidence_missing',
         'contract_no_reference',
         'Contract stage reached without a contract reference number',
         'Record the signed contract reference number.', o.owner_id, 'A', 'open', true
    FROM public.opportunities o
   WHERE o.sales_stage IN ('contract_received', 'won') AND o.contract_reference_number IS NULL
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS _n = ROW_COUNT; _raised := _raised + _n;
  -- 5. Tender award expected within 7d.
  INSERT INTO public.opportunity_flags
    (linked_record_type, linked_record_id, flag_kind, action_type, queue_action_type,
     condition_key, reason, recommended_action, action_owner_id, due_date, priority, status, ai_generated)
  SELECT 'tender', t.id, 'action_required', 'tender_decision_required', 'tender_review_needed',
         'expected_award:' || COALESCE(t.expected_award_date::text, '-'),
         'Tender award expected within 7 days',
         'Review the tender and confirm the go/no-go decision.',
         t.tender_owner_id, t.expected_award_date, 'A', 'open', true
    FROM public.tenders t
   WHERE t.expected_award_date IS NOT NULL
     AND t.expected_award_date <= _today + 7
     AND t.tender_stage NOT IN ('converted_to_jih', 'tender_lost_or_archived')
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS _n = ROW_COUNT; _raised := _raised + _n;
  -- 6. Follow-ups due today.
  INSERT INTO public.opportunity_flags
    (linked_record_type, linked_record_id, flag_kind, action_type, queue_action_type,
     condition_key, reason, recommended_action, action_owner_id, due_date, priority, status, ai_generated)
  SELECT 'opportunity', f.opportunity_id, 'action_required', 'follow_up_required', 'follow_up_due',
         'followup:' || f.id::text || ':' || f.due_date::text,
         'Follow-up due today', 'Complete today''s scheduled follow-up.',
         f.owner_id, f.due_date, f.cadence_tier, 'open', true
    FROM public.follow_ups f
   WHERE f.status = 'scheduled' AND f.due_date = _today AND f.opportunity_id IS NOT NULL
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS _n = ROW_COUNT; _raised := _raised + _n;
  -- 7. Follow-ups overdue.
  INSERT INTO public.opportunity_flags
    (linked_record_type, linked_record_id, flag_kind, risk_flag, queue_action_type,
     condition_key, reason, recommended_action, action_owner_id, due_date, priority, status, ai_generated)
  SELECT 'opportunity', f.opportunity_id, 'risk', 'follow_up_overdue', 'follow_up_overdue',
         'followup:' || f.id::text || ':' || f.due_date::text,
         'Follow-up overdue since ' || f.due_date::text,
         'Contact the customer immediately and reschedule.',
         f.owner_id, f.due_date, 'A', 'open', true
    FROM public.follow_ups f
   WHERE f.status NOT IN ('completed', 'cancelled') AND f.due_date < _today AND f.opportunity_id IS NOT NULL
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS _n = ROW_COUNT; _raised := _raised + _n;
  -- 8. Tier A/B with no next action.
  INSERT INTO public.opportunity_flags
    (linked_record_type, linked_record_id, flag_kind, queue_action_type,
     condition_key, reason, recommended_action, action_owner_id, priority, status, ai_generated)
  SELECT 'opportunity', o.id, 'action_required', 'no_next_action',
         'missing_next_action', 'Important opportunity has no next action set',
         'Set the next action and its due date.', o.owner_id, o.tier, 'open', true
    FROM public.opportunities o
   WHERE o.tier IN ('A', 'B') AND o.next_action IS NULL
     AND o.stage NOT IN ('won', 'lost', 'archived')
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS _n = ROW_COUNT; _raised := _raised + _n;
  -- 9. Tier A silent beyond an APPROVED threshold, measured from real contact.
  --
  -- Was: `last_activity_at IS NULL OR last_activity_at < now() - 14 days`.
  -- Two defects in one line, both corrected here.
  --
  --   NULL meant stale. It does not. `last_activity_at` is stamped by
  --   logActivity() for ANY activity — internal notes and unsent drafts
  --   included — and the importer never writes it at all, so every
  --   historically promoted opportunity carried NULL and this rule called each
  --   one a risk. Those deals hold years of relationship that predates this
  --   software; the CRM not knowing about it is a fact about the CRM.
  --
  --   14 was invented. current_sla_days() returns NULL when the business has
  --   set no policy, and its own comment tells callers to supply a fallback
  --   "so an unset policy never means everything is breaching". The fallback
  --   here is to raise NOTHING — with no approved threshold there is nothing
  --   for a deal to be late against.
  --
  -- sla_policies is empty today, so this rule is dormant BY DESIGN. Set a
  -- stalled_deal policy and it starts working, on the business's own number.
  INSERT INTO public.opportunity_flags
    (linked_record_type, linked_record_id, flag_kind, queue_action_type,
     condition_key, reason, recommended_action, action_owner_id, priority, status, ai_generated)
  SELECT 'opportunity', o.id, 'risk', 'inactive_tier_a_opportunity',
         'inactive_since:' || c.at::date::text,
         'Tier A opportunity with no client contact in '
           || public.current_sla_days('stalled_deal')::text || '+ days',
         'Log an activity or reassess the opportunity.', o.owner_id, 'A', 'open', true
    FROM public.opportunities o
    CROSS JOIN LATERAL (SELECT public.last_verified_client_contact(o.id) AS at) c
   WHERE o.tier = 'A' AND o.stage NOT IN ('won', 'lost', 'archived')
     AND public.current_sla_days('stalled_deal') IS NOT NULL
     AND c.at IS NOT NULL
     AND c.at < now() - make_interval(days => public.current_sla_days('stalled_deal'))
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS _n = ROW_COUNT; _raised := _raised + _n;
  -- 9b. No verified client contact ever recorded — DATA QUALITY, not risk.
  --
  -- The honest half of what rule 9 used to conflate. `action_required` and
  -- `missing_data` already exist in the vocabulary, so no new enum value is
  -- needed. Scoped to tier A exactly as rule 9 is: a gap worth chasing on the
  -- deals the business marked most important, rather than a nightly flag on
  -- every record with a thin history.
  --
  -- The condition_key is constant per opportunity, so ON CONFLICT DO NOTHING
  -- makes repeat runs a no-op; logging one real contact removes the row from
  -- the SELECT and the flag stops being re-raised.
  INSERT INTO public.opportunity_flags
    (linked_record_type, linked_record_id, flag_kind, queue_action_type,
     condition_key, reason, recommended_action, action_owner_id, priority, status, ai_generated)
  SELECT 'opportunity', o.id, 'action_required', 'missing_data',
         'no_engagement_history',
         'No client call, visit, meeting or sent message has ever been recorded',
         'Log the last real contact, or record one now.', o.owner_id, 'A', 'open', true
    FROM public.opportunities o
   WHERE o.tier = 'A' AND o.stage NOT IN ('won', 'lost', 'archived')
     AND public.last_verified_client_contact(o.id) IS NULL
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS _n = ROW_COUNT; _raised := _raised + _n;
  -- 10. Pending approvals.
  INSERT INTO public.opportunity_flags
    (linked_record_type, linked_record_id, flag_kind, queue_action_type,
     condition_key, reason, recommended_action, action_owner_id, priority, status, ai_generated)
  SELECT 'approval', a.id, 'action_required', 'approval_needed',
         'approval:' || a.id::text,
         'Pending ' || COALESCE(a.approval_type, 'approval') || ' approval',
         'Review and decide this approval.',
         COALESCE(a.assigned_approver, a.requested_by), 'A', 'open', true
    FROM public.approvals a
   WHERE a.status = 'pending'
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS _n = ROW_COUNT; _raised := _raised + _n;
  -- 11. Quotations with no follow-up in 5+ days.
  INSERT INTO public.opportunity_flags
    (linked_record_type, linked_record_id, flag_kind, queue_action_type,
     condition_key, reason, recommended_action, action_owner_id, priority, status, ai_generated)
  SELECT 'quotation', q.id, 'action_required', 'quotation_follow_up',
         'quotation:' || q.id::text || ':' || COALESCE(q.last_follow_up_at::date::text, '-'),
         'No follow-up on this quotation in 5+ days',
         'Follow up with the client on this quotation.', q.owner_id, 'B', 'open', true
    FROM public.quotations q
   WHERE q.status IN ('submitted', 'follow_up', 'negotiation')
     AND COALESCE(public.riyadh_date(q.last_follow_up_at), q.issued_date) < _today - 5
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS _n = ROW_COUNT; _raised := _raised + _n;
  -- 12. NEW — the submission is waiting on someone, and the deadline is near.
  --     Flagged to `assigned_to`, so the notification reaches the person
  --     actually holding the work rather than only the deal's owner.
  INSERT INTO public.opportunity_flags
    (linked_record_type, linked_record_id, flag_kind, action_type, queue_action_type,
     condition_key, reason, recommended_action, action_owner_id, due_date, priority, status, ai_generated)
  SELECT 'rfq', r.id, 'action_required', 'follow_up_required', 'submission_pending_on',
         'pending_on:' || r.assigned_to::text || ':' || r.response_due_date::text,
         'Submission due ' || r.response_due_date::text || ' is waiting on you',
         'Prepare and submit the quotation, or hand it back with a reason.',
         r.assigned_to, r.response_due_date,
         -- Explicit cast: a CASE expression yields text, and priority is
         -- priority_tier. Without this the rule fails even once the enum
         -- value exists — the second half of the same never-executed rule.
         (CASE WHEN r.response_due_date <= _today + 2 THEN 'A' ELSE 'B' END)::public.priority_tier,
         'open', true
    FROM public.rfqs r
   WHERE r.assigned_to IS NOT NULL
     AND r.status = 'open'
     AND r.response_due_date IS NOT NULL
     AND r.response_due_date <= _today + 7
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS _n = ROW_COUNT; _raised := _raised + _n;
  -- ============ 14. Intake "Need Information" overdue with no reply ============
  -- Price-memory stage 1. The gate has asked for the missing BOQ/drawings and
  -- named an owner and a due date since Phase 2, but nothing ever looked at the
  -- due date again: one notification fired when the request was made and that
  -- was the whole loop. The 2026 register shows where that ends — `ولم يتم الرد`
  -- ("no reply") on four tenders, written by hand because the system was not
  -- watching. This is that watch.
  --
  -- The flag's own owner is info_responsible_id: the person who was asked. It
  -- needs no new notifier — notify_overdue_items() already covers
  -- linked_record_type = 'inbox_item', so this escalates through the same path
  -- as every other overdue item in the Action Center.
  --
  -- `resubmitted_at IS NULL OR < info_requested_at` is what makes "no reply"
  -- precise: a request answered and handed back is not overdue, even if the
  -- date has passed, and a SECOND unanswered request after a resubmission is
  -- overdue again. The condition_key carries the due date, so each request
  -- round raises its own flag once and only once.
  INSERT INTO public.opportunity_flags
    (linked_record_type, linked_record_id, flag_kind, risk_flag, queue_action_type,
     condition_key, reason, recommended_action, action_owner_id, due_date, priority, status, ai_generated)
  SELECT 'inbox_item', i.id, 'risk', 'follow_up_overdue', 'follow_up_overdue',
         'intake_info_overdue:' || i.id::text || ':' || i.info_due_date::text,
         'Information requested at intake is overdue since ' || i.info_due_date::text,
         'Supply the missing items, or hand the request back with what is still unavailable.',
         i.info_responsible_id, i.info_due_date, 'A', 'open', true
    FROM public.inbox_items i
   WHERE i.review_state = 'need_information'
     AND i.info_due_date IS NOT NULL
     AND i.info_due_date < _today
     AND (i.resubmitted_at IS NULL OR i.resubmitted_at < i.info_requested_at)
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS _n = ROW_COUNT; _raised := _raised + _n;
  -- ============ 13. Notify owners of newly-overdue work ============
  -- Runs last, on purpose: the rules above may have just raised a flag that is
  -- already past its due date, and that flag should notify in the same pass
  -- rather than waiting a day.
  --
  -- Not a separate schedule. The PRD asks for "important item became overdue",
  -- and this function is already the periodic engine — pg_cron nightly plus the
  -- Action Center button through sales-os-api. Adding a second scheduler would
  -- give the two paths different behaviour, which is exactly what
  -- 20260806120000 set out to avoid when it made this the single source of
  -- truth for the rules.
  _notified := public.notify_overdue_items() + public.notify_due_follow_ups(_today);
  UPDATE public.automation_runs
     SET finished_at = now(), raised = _raised, notified = _notified
   WHERE id = _run_id;
  RETURN QUERY SELECT _run_id, _raised;
END $function$
;