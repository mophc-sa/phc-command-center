-- Daily 10 target import helpers (pg_temp: they exist only for the import transaction).
-- import.ts emits: begin → claims of the person running it → this file → one
-- pg_temp.td_project(...) per sheet row → November reassignment and follow-up
-- cancellation → a summary → commit. Nothing is deleted; undo is by tag.

-- The reps who receive targets (D2): the Daily 10 owners.
CREATE FUNCTION pg_temp.td_owners() RETURNS uuid[] LANGUAGE sql STABLE AS $$
  SELECT array_agg(owner_id ORDER BY owner_id) FROM public.target_daily_owners WHERE active
$$;

-- Same company: website domain first, then the exact name (case and spacing ignored).
CREATE FUNCTION pg_temp.td_company(_name text, _website text, _phone text, _owner uuid) RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE
  _id uuid;
  _dom text := lower(regexp_replace(regexp_replace(btrim(coalesce(_website, '')), '^https?://(www\.)?', '', 'i'), '/.*$', ''));
BEGIN
  IF nullif(btrim(_name), '') IS NULL THEN RETURN NULL; END IF;
  IF _dom <> '' THEN
    SELECT id INTO _id FROM public.companies
     WHERE lower(coalesce(website_domain, '')) = _dom OR lower(coalesce(website, '')) LIKE '%' || _dom || '%'
     ORDER BY created_at LIMIT 1;
  END IF;
  IF _id IS NULL THEN
    SELECT id INTO _id FROM public.companies
     WHERE lower(regexp_replace(btrim(name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim(_name), '\s+', ' ', 'g'))
     ORDER BY created_at LIMIT 1;
  END IF;
  IF _id IS NULL THEN
    INSERT INTO public.companies (name, company_type, website, phone, account_owner_id, extra_data)
    VALUES (btrim(_name), 'main_contractor', nullif(btrim(_website), ''), nullif(btrim(_phone), ''), _owner,
            jsonb_build_object('tag', 'targets-2026-12'))
    RETURNING id INTO _id;
  ELSE
    -- Fill blanks only; never overwrite what a person entered.
    UPDATE public.companies
       SET phone = coalesce(phone, nullif(btrim(_phone), '')),
           website = coalesce(website, nullif(btrim(_website), ''))
     WHERE id = _id AND (phone IS NULL OR website IS NULL);
  END IF;
  RETURN _id;
END $$;

-- Owner rule (D2): the company's account owner if they get targets; else the rep on
-- its latest deal; else whoever already holds this company's targets; else the rep
-- with the fewest open targets.
CREATE FUNCTION pg_temp.td_pick_owner(_company uuid, _contractor_text text) RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE _o uuid; _owners uuid[] := pg_temp.td_owners();
BEGIN
  IF _company IS NOT NULL THEN
    SELECT account_owner_id INTO _o FROM public.companies WHERE id = _company AND account_owner_id = ANY(_owners);
    IF _o IS NULL THEN
      SELECT owner_id INTO _o FROM public.opportunities
       WHERE (company_id = _company OR main_contractor_id = _company) AND owner_id = ANY(_owners)
       ORDER BY updated_at DESC LIMIT 1;
    END IF;
    IF _o IS NULL THEN
      SELECT owner_id INTO _o FROM public.leads
       WHERE company_id = _company AND owner_id = ANY(_owners) AND archived_at IS NULL LIMIT 1;
    END IF;
  ELSIF nullif(btrim(_contractor_text), '') IS NOT NULL THEN
    SELECT owner_id INTO _o FROM public.leads
     WHERE lower(btrim(main_contractor_guess)) = lower(btrim(_contractor_text)) AND owner_id = ANY(_owners)
       AND archived_at IS NULL LIMIT 1;
  END IF;
  IF _o IS NULL THEN
    SELECT u INTO _o FROM unnest(_owners) u
     ORDER BY (SELECT count(*) FROM public.leads l
                WHERE l.owner_id = u AND l.archived_at IS NULL
                  AND l.lead_stage::text NOT IN ('converted', 'rejected')), u
     LIMIT 1;
  END IF;
  RETURN _o;
END $$;

-- One sheet row. _p carries the parsed row (see parse.ts ProjectRow).
CREATE FUNCTION pg_temp.td_project(_p jsonb) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE
  _company uuid; _contact uuid; _owner uuid; _lead uuid;
  _extra jsonb := coalesce(_p->'extra', '{}'::jsonb);
BEGIN
  -- Owner before the company, so a new company gets the same rep as its lead.
  _owner := pg_temp.td_pick_owner(
    (SELECT id FROM public.companies WHERE lower(btrim(name)) = lower(btrim(_p->>'contractor')) LIMIT 1),
    _p->>'contractor_text');
  IF (_p->>'single_contractor')::boolean THEN
    _company := pg_temp.td_company(_p->>'contractor', _p->>'website', _p->>'company_phone', _owner);
    _owner := coalesce(pg_temp.td_pick_owner(_company, NULL), _owner);
  END IF;

  IF _company IS NOT NULL AND nullif(btrim(_p->>'key_person'), '') IS NOT NULL THEN
    SELECT id INTO _contact FROM public.contacts
     WHERE company_id = _company AND lower(btrim(name)) = lower(btrim(_p->>'key_person')) LIMIT 1;
    IF _contact IS NULL THEN
      INSERT INTO public.contacts (company_id, name, title, phone, linkedin, owner_id, source, extra_data)
      VALUES (_company, btrim(_p->>'key_person'), nullif(_p->>'key_person_role', ''), nullif(_p->>'mobile', ''),
              nullif(_p->>'linkedin', ''), _owner, 'targets-2026-12',
              jsonb_build_object('tag', 'targets-2026-12', 'sources', _p->'extra'->'sources'))
      RETURNING id INTO _contact;
    ELSE
      UPDATE public.contacts SET phone = coalesce(phone, nullif(_p->>'mobile', '')),
                                 linkedin = coalesce(linkedin, nullif(_p->>'linkedin', ''))
       WHERE id = _contact;
    END IF;
  END IF;

  SELECT id INTO _lead FROM public.leads
   WHERE archived_at IS NULL AND lower(btrim(project_name)) = lower(btrim(_p->>'project'))
   ORDER BY created_at LIMIT 1;

  IF _lead IS NULL THEN
    INSERT INTO public.leads (source, source_url, project_name, location, main_contractor_guess, lead_stage,
                              project_stage_estimate, research_notes, owner_id, company_id, contact_id, extra_data)
    VALUES ('import', nullif(_p->>'source_url', ''), btrim(_p->>'project'), nullif(_p->>'location', ''),
            nullif(_p->>'contractor_text', ''), 'research',
            nullif(_p->>'stage', '')::public.project_stage, nullif(_p->>'notes', ''), _owner, _company, _contact,
            _extra || jsonb_build_object('tag', 'targets-2026-12'))
    RETURNING id INTO _lead;
    RETURN 'new';
  END IF;

  -- Already known: fill blanks and keep the newest evidence; owner stays.
  UPDATE public.leads
     SET company_id = coalesce(company_id, _company),
         contact_id = coalesce(contact_id, _contact),
         location = coalesce(location, nullif(_p->>'location', '')),
         main_contractor_guess = coalesce(main_contractor_guess, nullif(_p->>'contractor_text', '')),
         project_stage_estimate = coalesce(project_stage_estimate, nullif(_p->>'stage', '')::public.project_stage),
         research_notes = coalesce(nullif(_p->>'notes', ''), research_notes),
         -- an earlier tag (targets-2026-11) stays: its undo must still find it
         extra_data = coalesce(extra_data, '{}'::jsonb) || _extra || jsonb_build_object('seen_in', 'targets-2026-12')
   WHERE id = _lead;
  RETURN 'updated';
END $$;
