-- =============================================================================
-- Marie's stage 2, part 3 (2026-12-16): the AI suggests requests from each
-- person's own inbox, and the person confirms.
--
-- outlook-sync (every five minutes, per connected mailbox) looks at the inbox's
-- last three days, keeps mail whose subject looks like a pricing request, and
-- has the agent mail_inbox_scan read the whole conversation. A request-shaped
-- one becomes a SUGGESTION (info_mail via = 'scan', status 'new'); everything
-- else is marked dismissed and keeps no text. The owner sees suggestions on
-- My Day and presses Create request (New Intake opens filled, files copied) or
-- Dismiss. Nothing enters the pipeline on its own (DECISIONS 2026-12-16).
--
-- Each person can turn suggestions off (mail_connections.inbox_suggestions).
-- =============================================================================

ALTER TABLE public.mail_connections ADD COLUMN IF NOT EXISTS inbox_suggestions boolean NOT NULL DEFAULT true;

ALTER TABLE public.info_mail ADD COLUMN IF NOT EXISTS ai_fields jsonb;
ALTER TABLE public.info_mail DROP CONSTRAINT IF EXISTS info_mail_via_check;
ALTER TABLE public.info_mail ADD CONSTRAINT info_mail_via_check
  CHECK (via IN ('info', 'link', 'category', 'scan') AND (via = 'info') = (mailbox_owner IS NULL));
CREATE INDEX IF NOT EXISTS info_mail_scan_open_idx ON public.info_mail (mailbox_owner, received_at DESC)
  WHERE via = 'scan' AND status = 'new';

-- Its own daily bucket (the service caller is one account for every mailbox):
-- 150 reads a day across all mailboxes, so the scan can never starve info@ triage.
INSERT INTO public.ai_usage_limits VALUES ('inbox_scan', 150, 150) ON CONFLICT (kind) DO NOTHING;

-- The person's switch. null = no Outlook connected.
CREATE OR REPLACE FUNCTION public.mail_scan_get() RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); r boolean;
BEGIN
  IF u IS NULL OR NOT public.has_app_access(u) THEN RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501'; END IF;
  SELECT inbox_suggestions INTO r FROM public.mail_connections WHERE user_id = u AND status = 'active';
  RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.mail_scan_set(_on boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid();
BEGIN
  IF u IS NULL OR NOT public.has_app_access(u) THEN RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501'; END IF;
  UPDATE public.mail_connections SET inbox_suggestions = coalesce(_on, true) WHERE user_id = u;
  -- Off means off: what was suggested and not acted on goes away.
  IF _on IS NOT TRUE THEN
    UPDATE public.info_mail SET status = 'dismissed', handled_by = u, handled_at = now(), ai_fields = NULL
     WHERE via = 'scan' AND mailbox_owner = u AND status = 'new';
  END IF;
END $$;

-- The agent's answer is in (service only). A request-shaped, confident read stays
-- as a suggestion with the AI's fields; anything else is dismissed and keeps no
-- text. A null category is a failed read: counted, and after three the row is
-- closed as not-a-request so it is not retried forever.
CREATE OR REPLACE FUNCTION public.mail_scan_store(
  _mail_id uuid, _category text, _confidence numeric, _summary text, _fields jsonb)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE m public.info_mail; keep boolean;
BEGIN
  SELECT * INTO m FROM public.info_mail WHERE id = _mail_id AND via = 'scan' AND category = 'unclassified' FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF _category IS NULL THEN
    IF m.triage_attempts + 1 >= 3 THEN
      UPDATE public.info_mail SET category = 'general', status = 'dismissed', body_text = NULL, triage_attempts = 3 WHERE id = _mail_id;
      RETURN 'closed';
    END IF;
    UPDATE public.info_mail SET triage_attempts = triage_attempts + 1 WHERE id = _mail_id;
    RETURN 'retry';
  END IF;
  keep := _category IN ('rfq', 'quotation_request') AND coalesce(_confidence, 0) >= 0.6
          AND jsonb_typeof(_fields) = 'object';
  UPDATE public.info_mail SET
    category = CASE WHEN _category IN ('rfq','quotation_request','supplier','finance','hr','general','spam') THEN _category ELSE 'general' END,
    confidence = greatest(0, least(1, coalesce(_confidence, 0))),
    summary = left(_summary, 400),
    ai_fields = CASE WHEN keep THEN _fields END,
    status = CASE WHEN keep THEN 'new' ELSE 'dismissed' END,
    body_text = NULL,           -- the thread is read again from Outlook when the person opens it
    triage_attempts = triage_attempts + 1
  WHERE id = _mail_id;
  RETURN CASE WHEN keep THEN 'suggested' ELSE 'ignored' END;
END $$;
REVOKE ALL ON FUNCTION public.mail_scan_store(uuid, text, numeric, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mail_scan_store(uuid, text, numeric, text, jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.mail_suggestion_dismiss(_mail_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid();
BEGIN
  IF u IS NULL OR NOT public.has_app_access(u) THEN RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501'; END IF;
  UPDATE public.info_mail SET status = 'dismissed', handled_by = u, handled_at = now(), ai_fields = NULL
   WHERE id = _mail_id AND via = 'scan' AND mailbox_owner = u AND status = 'new';
  IF NOT FOUND THEN RAISE EXCEPTION 'not your suggestion, or already handled' USING ERRCODE = '42501'; END IF;
END $$;

-- A saved request takes its source email: a pasted one (link) or an opened suggestion (scan).
CREATE OR REPLACE FUNCTION public.mail_request_attach(_mail_id uuid, _inbox_item_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid();
BEGIN
  IF u IS NULL OR NOT public.has_app_access(u) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.inbox_items WHERE id = _inbox_item_id AND created_by = u) THEN
    RAISE EXCEPTION 'not your request' USING ERRCODE = '42501';
  END IF;
  UPDATE public.info_mail
     SET inbox_item_id = _inbox_item_id, status = 'intake_created', handled_by = u, handled_at = now(), ai_fields = NULL
   WHERE id = _mail_id AND mailbox_owner = u AND inbox_item_id IS NULL
     AND ((via = 'link') OR (via = 'scan' AND status = 'new'));
  IF NOT FOUND THEN RAISE EXCEPTION 'not your email, or already used' USING ERRCODE = '42501'; END IF;
END $$;

REVOKE ALL ON FUNCTION public.mail_scan_get() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mail_scan_set(boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mail_suggestion_dismiss(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mail_scan_get() TO authenticated;
GRANT EXECUTE ON FUNCTION public.mail_scan_set(boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mail_suggestion_dismiss(uuid) TO authenticated;
