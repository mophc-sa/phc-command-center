-- =============================================================================
-- Marie, 2026-12-02: the milestone checklist gets "Verbally awarded". Ticking
-- it moves the deal to the verbal award stage (the page calls
-- override_sales_stage for a commercial manager), so the stage no longer lags
-- behind what the checklist says.
-- =============================================================================
ALTER TYPE public.opportunity_milestone ADD VALUE IF NOT EXISTS 'verbally_awarded';
