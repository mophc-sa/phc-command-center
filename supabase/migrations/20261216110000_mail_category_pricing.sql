-- =============================================================================
-- Marie's stage 2, part 2 (2026-12-16): the Outlook category "PHC Pricing".
--
-- A person marks an email in their own Outlook with the category PHC Pricing.
-- outlook-sync (every five minutes, per connected mailbox) finds it, stores it
-- as via = 'category', copies its attachments into the document registry
-- under that person, has mail_request_read read the request, and calls
-- mail_category_apply: the request is created in the review queue as theirs,
-- type JIH, with the files attached. A reviewer approves it with one click as
-- today — nothing reaches pricing without a person.
-- =============================================================================

ALTER TABLE public.info_mail DROP CONSTRAINT IF EXISTS info_mail_via_check;
ALTER TABLE public.info_mail ADD CONSTRAINT info_mail_via_check
  CHECK (via IN ('info', 'link', 'category') AND (via = 'info') = (mailbox_owner IS NULL));

CREATE OR REPLACE FUNCTION public.info_mail_create_intake(_mail_id uuid, _fields jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  m public.info_mail;
  f jsonb := CASE WHEN jsonb_typeof(_fields) = 'object' THEN _fields ELSE '{}'::jsonb END;
  owner uuid;
  item uuid;
  value_text text := btrim(coalesce(f->>'estimated_value', ''));
  deadline_text text := btrim(coalesce(f->>'deadline', ''));
  deadline_val date;
  notes text;
  ai_fields text[];
BEGIN
  SELECT * INTO m FROM public.info_mail WHERE id = _mail_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'info mail not found' USING ERRCODE = 'P0002'; END IF;
  IF m.inbox_item_id IS NOT NULL THEN RETURN m.inbox_item_id; END IF;

  -- 20261216110000: a person's own email (Outlook category) is theirs; info@ mail goes by sender.
  owner := coalesce(m.mailbox_owner, public.info_mail_owner_for(m.from_email));
  IF deadline_text ~ '^\d{4}-\d{2}-\d{2}$' THEN
    BEGIN deadline_val := deadline_text::date; EXCEPTION WHEN others THEN deadline_val := NULL; END;
  END IF;
  notes := concat_ws(E'\n',
    CASE WHEN m.via = 'info' THEN 'From info@: ' ELSE 'From Outlook (PHC Pricing): ' END || coalesce(m.summary, m.subject, ''),
    CASE WHEN cardinality(m.attachment_names) > 0
         THEN 'Attachments: ' || array_to_string(m.attachment_names, ', ') END);

  -- 20261116150100: the columns whose value is the AI's reading, not the mail headers.
  ai_fields := array_remove(ARRAY[
    CASE WHEN nullif(btrim(f->>'company'), '') IS NOT NULL THEN 'company_name' END,
    CASE WHEN nullif(btrim(f->>'contact_name'), '') IS NOT NULL THEN 'contact_name' END,
    CASE WHEN nullif(btrim(f->>'phone'), '') IS NOT NULL THEN 'phone' END,
    CASE WHEN nullif(btrim(f->>'email'), '') IS NOT NULL THEN 'email' END,
    CASE WHEN nullif(btrim(f->>'project_name'), '') IS NOT NULL THEN 'project_name' END,
    CASE WHEN nullif(btrim(f->>'location'), '') IS NOT NULL THEN 'location' END,
    CASE WHEN nullif(btrim(f->>'scope'), '') IS NOT NULL THEN 'scope' END,
    CASE WHEN value_text ~ '^[0-9]{1,13}(\.[0-9]{1,2})?$' THEN 'estimated_value' END,
    CASE WHEN deadline_val IS NOT NULL THEN 'deadline' END,
    CASE WHEN nullif(btrim(f->>'client_rfq_ref'), '') IS NOT NULL THEN 'client_rfq_reference' END
  ], NULL);

  INSERT INTO public.inbox_items (
    source_type, source_name, company_name, contact_name, phone, email, project_name,
    location, scope, estimated_value, deadline, client_rfq_reference, notes, evidence_url,
    classification, request_type, created_by, ai_extracted_fields)
  VALUES (
    CASE WHEN m.via = 'info' THEN 'info_mailbox' ELSE 'email_placeholder' END::public.inbox_source_type,
    left(coalesce(nullif(btrim(m.from_name), ''), m.from_email), 200),
    nullif(btrim(f->>'company'), ''),
    coalesce(nullif(btrim(f->>'contact_name'), ''), nullif(btrim(m.from_name), '')),
    nullif(btrim(f->>'phone'), ''),
    coalesce(nullif(btrim(f->>'email'), ''), m.from_email),
    left(coalesce(nullif(btrim(f->>'project_name'), ''), m.subject, 'info@ request'), 300),
    nullif(btrim(f->>'location'), ''),
    nullif(btrim(f->>'scope'), ''),
    CASE WHEN value_text ~ '^[0-9]{1,13}(\.[0-9]{1,2})?$' THEN value_text::numeric END,
    deadline_val,
    nullif(btrim(f->>'client_rfq_ref'), ''),
    notes,
    m.web_link,
    -- A person who marks an email "PHC Pricing" is asking for a contractor RFQ to be priced;
    -- the reviewer can change the type before approving.
    'rfq', CASE WHEN m.via = 'category' THEN 'jih' ELSE 'unknown' END, owner, ai_fields)
  RETURNING id INTO item;

  UPDATE public.info_mail SET inbox_item_id = item, status = 'intake_created' WHERE id = _mail_id;
  IF m.via = 'category' AND EXISTS (SELECT 1 FROM unnest(m.attachment_names) a
       WHERE a ~* '(\mboq\M|bill.?of.?quantit|كميات|\.xlsx?$)') THEN
    UPDATE public.inbox_items SET has_boq = true WHERE id = item;
  END IF;
  IF owner IS NOT NULL THEN
    UPDATE public.inbox_items SET assigned_owner_id = owner WHERE id = item;
  END IF;
  RETURN item;
END $function$;

-- The read is in: settle the row and create the request (once). The person
-- marked the email, so a request is created whatever the AI's category; an
-- AI outage still creates it from the headers.
CREATE OR REPLACE FUNCTION public.mail_category_apply(
  _mail_id uuid, _category text, _confidence numeric, _summary text, _fields jsonb, _documents uuid[])
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  m public.info_mail;
  item uuid;
BEGIN
  UPDATE public.info_mail
     SET category = CASE WHEN _category IN ('rfq','quotation_request','supplier','finance','hr','general','spam')
                         THEN _category ELSE 'general' END,
         confidence = greatest(0, least(1, coalesce(_confidence, 0))),
         summary = left(_summary, 400),
         triage_attempts = triage_attempts + 1
   WHERE id = _mail_id AND via = 'category' AND category = 'unclassified'
  RETURNING * INTO m;
  IF NOT FOUND THEN RETURN NULL; END IF;
  item := public.info_mail_create_intake(_mail_id, _fields);
  INSERT INTO public.document_links (document_id, entity_type, entity_id, link_role, linked_by)
  SELECT d.id, 'inbox_item', item, 'email_attachment', m.mailbox_owner
    FROM public.documents d
   WHERE d.id = ANY(coalesce(_documents, '{}')) AND d.uploaded_by = m.mailbox_owner
  ON CONFLICT DO NOTHING;
  RETURN item;
END $$;
REVOKE ALL ON FUNCTION public.mail_category_apply(uuid, text, numeric, text, jsonb, uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mail_category_apply(uuid, text, numeric, text, jsonb, uuid[]) TO service_role;
