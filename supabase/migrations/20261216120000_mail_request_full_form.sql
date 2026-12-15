-- =============================================================================
-- 2026-12-16: an email request fills the whole New Intake form.
--
-- mail_request_read now reads the whole thread and returns every field of the
-- form the email can answer (request type, who sent it, owner, contractor,
-- consultant, scope type, city, stage, what was sent, requirements). The
-- Outlook-category path creates its request through info_mail_create_intake:
-- this keeps those fields too. A list value is stored only when it is one of
-- its column's enum values. info@ triage returns none of these keys, so info@
-- requests are unchanged.
-- =============================================================================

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
  -- 20261216120000: a list value is kept only when it is one of its column's enum values.
  pick text;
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
    nullif(btrim(f->>'requirements'), ''),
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
    CASE WHEN nullif(btrim(f->>'client_rfq_ref'), '') IS NOT NULL THEN 'client_rfq_reference' END,
    CASE WHEN nullif(btrim(f->>'contact_title'), '') IS NOT NULL THEN 'contact_title' END,
    CASE WHEN nullif(btrim(f->>'client_owner'), '') IS NOT NULL THEN 'client_owner' END,
    CASE WHEN nullif(btrim(f->>'main_contractor'), '') IS NOT NULL THEN 'main_contractor' END,
    CASE WHEN nullif(btrim(f->>'consultant'), '') IS NOT NULL THEN 'consultant' END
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
    'rfq',
    CASE WHEN m.via = 'category' AND f->>'request_type' IN ('jih','tender_contractor','tender_government') THEN f->>'request_type'
         WHEN m.via = 'category' THEN 'jih' ELSE 'unknown' END,
    owner, ai_fields)
  RETURNING id INTO item;

  UPDATE public.info_mail SET inbox_item_id = item, status = 'intake_created' WHERE id = _mail_id;
  IF m.via = 'category' AND EXISTS (SELECT 1 FROM unnest(m.attachment_names) a
       WHERE a ~* '(\mboq\M|bill.?of.?quantit|كميات|\.xlsx?$)') THEN
    UPDATE public.inbox_items SET has_boq = true WHERE id = item;
  END IF;
  -- 20261216120000: the rest of the form, from mail_request_read (info@ triage has none of these keys).
  IF m.via <> 'info' THEN
    UPDATE public.inbox_items SET
      contact_title   = left(nullif(btrim(f->>'contact_title'), ''), 120),
      client_owner    = left(nullif(btrim(f->>'client_owner'), ''), 200),
      main_contractor = left(nullif(btrim(f->>'main_contractor'), ''), 200),
      consultant      = left(nullif(btrim(f->>'consultant'), ''), 200),
      has_boq         = has_boq OR coalesce(f->>'has_boq', '') = 'true',
      has_drawings    = has_drawings OR coalesce(f->>'has_drawings', '') = 'true'
                        OR EXISTS (SELECT 1 FROM unnest(m.attachment_names) a WHERE a ~* '(\mdwg\M|drawing|layout|مخطط|رسومات)'),
      has_specs       = has_specs OR coalesce(f->>'has_specs', '') = 'true'
                        OR EXISTS (SELECT 1 FROM unnest(m.attachment_names) a WHERE a ~* '(\mspec|مواصفات)')
    WHERE id = item;
    pick := f->>'rfq_from';
    IF pick = ANY (enum_range(NULL::public.inbox_rfq_from)::text[]) THEN
      UPDATE public.inbox_items SET rfq_from = pick::public.inbox_rfq_from WHERE id = item;
    END IF;
    pick := f->>'scope_type';
    IF pick = ANY (enum_range(NULL::public.inbox_scope)::text[]) THEN
      UPDATE public.inbox_items SET scope_type = pick::public.inbox_scope WHERE id = item;
    END IF;
    pick := f->>'location_city';
    IF pick = ANY (enum_range(NULL::public.inbox_location)::text[]) THEN
      UPDATE public.inbox_items SET location_city = pick::public.inbox_location,
        location_other = CASE WHEN pick = 'other' THEN left(nullif(btrim(f->>'location'), ''), 200) END
      WHERE id = item;
    END IF;
    pick := f->>'project_stage';
    IF pick = ANY (enum_range(NULL::public.project_stage)::text[]) THEN
      UPDATE public.inbox_items SET project_stage = pick::public.project_stage WHERE id = item;
    END IF;
  END IF;
  IF owner IS NOT NULL THEN
    UPDATE public.inbox_items SET assigned_owner_id = owner WHERE id = item;
  END IF;
  RETURN item;
END $function$;
