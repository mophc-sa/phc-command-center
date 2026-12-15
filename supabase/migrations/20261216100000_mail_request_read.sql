-- =============================================================================
-- Marie's stage 2, part 1 (2026-12-16): New Intake reads one email.
--
-- A person pastes an Outlook link (or the email's text) into New Intake. The
-- sales-os-api handler outlook_read_request reads that message from THEIR OWN
-- connected mailbox, stores it here as via = 'link', copies its attachments
-- into the document registry, and the mail_request_read agent fills the form.
-- The row is the request's source email once the intake is saved.
--
-- info_mail was the info@ mailbox only. Rows from a person's own mailbox are
-- theirs: routers' blanket read stays on info@ rows, and every info@ path
-- (the pass, the router screens) filters via = 'info'.
-- =============================================================================

ALTER TABLE public.info_mail
  ADD COLUMN IF NOT EXISTS mailbox_owner uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS via text NOT NULL DEFAULT 'info';
ALTER TABLE public.info_mail DROP CONSTRAINT IF EXISTS info_mail_via_check;
ALTER TABLE public.info_mail ADD CONSTRAINT info_mail_via_check
  CHECK (via IN ('info', 'link') AND (via = 'info') = (mailbox_owner IS NULL));
CREATE INDEX IF NOT EXISTS info_mail_mailbox_owner_idx ON public.info_mail (mailbox_owner) WHERE mailbox_owner IS NOT NULL;

DROP POLICY IF EXISTS info_mail_readers ON public.info_mail;
CREATE POLICY info_mail_readers ON public.info_mail FOR SELECT TO authenticated USING (
  (via = 'info' AND public.is_pipeline_operator(auth.uid()))
  OR mailbox_owner = auth.uid()
  OR (opportunity_id IS NOT NULL AND public.can_read_boq(opportunity_id, auth.uid()))
  OR (inbox_item_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.inbox_items i
         WHERE i.id = info_mail.inbox_item_id
           AND auth.uid() IN (i.assigned_owner_id, i.created_by)))
);

-- Router actions touch info@ rows only.
CREATE OR REPLACE FUNCTION public.info_mail_dismiss(_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid();
BEGIN
  IF u IS NULL OR NOT public.is_pipeline_operator(u) THEN
    RAISE EXCEPTION 'Only sales managers, BD and sales ops route info@ mail' USING ERRCODE = '42501';
  END IF;
  UPDATE public.info_mail SET status = 'dismissed', handled_by = u, handled_at = now()
   WHERE id = _id AND via = 'info' AND status = 'new' AND inbox_item_id IS NULL
     AND (handled_at IS NULL OR handled_at < now() - interval '5 minutes');
  IF NOT FOUND THEN RAISE EXCEPTION 'This message was already handled' USING ERRCODE = 'P0002'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.info_mail_dismiss_spam()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); n integer;
BEGIN
  IF u IS NULL OR NOT public.is_pipeline_operator(u) THEN
    RAISE EXCEPTION 'Only sales managers, BD and sales ops route info@ mail' USING ERRCODE = '42501';
  END IF;
  UPDATE public.info_mail SET status = 'dismissed', handled_by = u, handled_at = now()
   WHERE via = 'info' AND status = 'new' AND category = 'spam' AND inbox_item_id IS NULL AND handled_at IS NULL;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

-- The saved intake gets its source email (once, by the person who read it).
-- info_mail_link_conversion then carries it to the deal on routing.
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
     SET inbox_item_id = _inbox_item_id, status = 'intake_created', handled_by = u, handled_at = now()
   WHERE id = _mail_id AND via = 'link' AND mailbox_owner = u AND inbox_item_id IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'not your email, or already used' USING ERRCODE = '42501'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.mail_request_attach(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mail_request_attach(uuid, uuid) TO authenticated;
