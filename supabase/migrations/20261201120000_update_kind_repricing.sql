-- Mo, 2026-12-01: a project update for "Received new files for re-pricing",
-- between "Offer sent" and "Revised offer sent". The list mirrors
-- UPDATE_KINDS in src/lib/project-tracking.ts (a test holds the two together).
ALTER TABLE public.opportunity_updates DROP CONSTRAINT IF EXISTS opportunity_updates_kind_check;
ALTER TABLE public.opportunity_updates ADD CONSTRAINT opportunity_updates_kind_check CHECK (kind = ANY (ARRAY[
  'offer_sent', 'repricing_files_received', 'revised_offer_sent', 'po_received', 'contract_signed',
  'awaiting_payment', 'payment_received', 'awaiting_client', 'site_visit', 'progress_update', 'other',
  'meeting_summary'
]::text[]));
