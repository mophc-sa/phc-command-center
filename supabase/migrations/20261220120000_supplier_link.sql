-- =============================================================================
-- Supplier link, slice 1: tables and functions (design: docs/superpowers/specs/2026-12-20-supplier-emailed-link-design.md,
-- Mo approved 2026-12-20; amends the 2026-11-08 "account + two-step" rule).
--
-- A pricer issues ONE link per request: a secret token (in the URL) and a 6-digit
-- code (in the same email). Both are returned once and stored only as hashes.
-- The supplier verifies token+code through the Edge Function (service_role only),
-- gets an 8-hour session scoped to that one request, and reads/submits through
-- supplier_link_* functions, which reuse the portal's own rules (_supplier_*_core).
-- Wrong codes: 5 tries, then the link is locked until a pricer issues a new one.
-- Nothing here is executable by authenticated or anon except issue/revoke (pricers).
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.supplier_links (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id   uuid NOT NULL REFERENCES public.supplier_invitations(id) ON DELETE RESTRICT,
  token_hash      text NOT NULL UNIQUE,
  code_hash       text NOT NULL,
  expires_at      timestamptz NOT NULL,
  failed_attempts integer NOT NULL DEFAULT 0,
  locked_at       timestamptz,
  revoked_at      timestamptz,
  revoked_by      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_by      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  last_verified_at timestamptz
);
-- One live link per request: issuing a new one revokes the old.
CREATE UNIQUE INDEX IF NOT EXISTS supplier_links_one_live ON public.supplier_links (invitation_id) WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS public.supplier_link_sessions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id    uuid NOT NULL REFERENCES public.supplier_links(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.supplier_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_link_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.supplier_links, public.supplier_link_sessions FROM anon, authenticated;
GRANT ALL ON public.supplier_links, public.supplier_link_sessions TO service_role;
CREATE POLICY audit_session_boundary ON public.supplier_links AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.has_app_access(auth.uid()))) WITH CHECK ((SELECT public.has_app_access(auth.uid())));
CREATE POLICY audit_session_boundary ON public.supplier_link_sessions AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.has_app_access(auth.uid()))) WITH CHECK ((SELECT public.has_app_access(auth.uid())));

CREATE OR REPLACE FUNCTION public._supplier_link_hash(_v text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT encode(sha256(convert_to(_v, 'utf8')), 'hex'); $$;
REVOKE ALL ON FUNCTION public._supplier_link_hash(text) FROM PUBLIC, anon, authenticated;

-- A pricer issues (or re-issues) the link of an open request. Returns the secrets once.
CREATE OR REPLACE FUNCTION public.supplier_link_issue(_invitation_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); inv public.supplier_invitations; l public.supplier_links;
        tok text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
        code text := lpad((('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))::bit(32)::bigint % 1000000)::text, 6, '0');
        lid uuid := gen_random_uuid(); exp timestamptz;
BEGIN
  IF NOT public.is_pricer(u) THEN
    RAISE EXCEPTION 'Only estimation or finance issue a supplier link. | إصدار رابط المورد للتقدير أو المالية.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO inv FROM public.supplier_invitations WHERE id = _invitation_id FOR UPDATE;
  IF NOT FOUND OR NOT public._supplier_invitation_editable(inv) THEN
    RAISE EXCEPTION 'The request is not open at the supplier. | الطلب ليس مفتوحاً لدى المورد.' USING ERRCODE = 'P0001';
  END IF;
  UPDATE public.supplier_links SET revoked_at = now(), revoked_by = u WHERE invitation_id = inv.id AND revoked_at IS NULL;
  -- Valid until two days after the reply-by date (end of day, Riyadh).
  exp := ((inv.reply_by + 3)::timestamp AT TIME ZONE 'Asia/Riyadh');
  IF exp <= now() THEN exp := now() + interval '2 days'; END IF;
  INSERT INTO public.supplier_links (id, invitation_id, token_hash, code_hash, expires_at, created_by)
  VALUES (lid, inv.id, public._supplier_link_hash(tok), public._supplier_link_hash(lid::text || ':' || code), exp, u)
  RETURNING * INTO l;
  INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after_value)
  SELECT u, 'user', 'supplier_link.issued', 'opportunity', f.opportunity_id,
         jsonb_build_object('invitation_id', inv.id, 'link_id', l.id, 'expires_at', l.expires_at)
    FROM public.pricing_files f WHERE f.id = inv.file_id;
  RETURN jsonb_build_object('token', tok, 'code', code, 'expires_at', l.expires_at);
END $$;
REVOKE ALL ON FUNCTION public.supplier_link_issue(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.supplier_link_issue(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.supplier_link_revoke(_invitation_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); n integer;
BEGIN
  IF NOT public.is_pricer(u) THEN
    RAISE EXCEPTION 'Only estimation or finance revoke a supplier link. | إلغاء رابط المورد للتقدير أو المالية.' USING ERRCODE = '42501';
  END IF;
  UPDATE public.supplier_links SET revoked_at = now(), revoked_by = u WHERE invitation_id = _invitation_id AND revoked_at IS NULL;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n > 0 THEN
    INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after_value)
    SELECT u, 'user', 'supplier_link.revoked', 'opportunity', f.opportunity_id, jsonb_build_object('invitation_id', i.id)
      FROM public.supplier_invitations i JOIN public.pricing_files f ON f.id = i.file_id WHERE i.id = _invitation_id;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.supplier_link_revoke(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.supplier_link_revoke(uuid) TO authenticated;

-- Edge Function only. Never raises on a bad token or code (a raise would roll back the
-- failed-attempt counter); answers {ok:false, reason} with the same words for unknown,
-- revoked and expired links.
CREATE OR REPLACE FUNCTION public.supplier_link_verify(_token text, _code text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE l public.supplier_links; st text := public._supplier_link_hash(coalesce(_token, '')); sess text;
BEGIN
  SELECT * INTO l FROM public.supplier_links WHERE token_hash = st FOR UPDATE;
  IF NOT FOUND OR l.revoked_at IS NOT NULL OR l.expires_at <= now()
     OR NOT EXISTS (SELECT 1 FROM public.supplier_invitations i WHERE i.id = l.invitation_id AND i.status <> 'cancelled') THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid');
  END IF;
  IF l.locked_at IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'locked');
  END IF;
  IF public._supplier_link_hash(l.id::text || ':' || coalesce(_code, '')) <> l.code_hash THEN
    UPDATE public.supplier_links
       SET failed_attempts = failed_attempts + 1,
           locked_at = CASE WHEN failed_attempts + 1 >= 5 THEN now() END
     WHERE id = l.id;
    RETURN jsonb_build_object('ok', false, 'reason', CASE WHEN l.failed_attempts + 1 >= 5 THEN 'locked' ELSE 'invalid' END);
  END IF;
  sess := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  INSERT INTO public.supplier_link_sessions (link_id, token_hash, expires_at)
  VALUES (l.id, public._supplier_link_hash(sess), least(now() + interval '8 hours', l.expires_at));
  UPDATE public.supplier_links SET failed_attempts = 0, last_verified_at = now() WHERE id = l.id;
  RETURN jsonb_build_object('ok', true, 'session', sess, 'invitation_id', l.invitation_id);
END $$;
REVOKE ALL ON FUNCTION public.supplier_link_verify(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.supplier_link_verify(text, text) TO service_role;

-- The request a live session belongs to; 42501 for anything else (same words for every cause).
CREATE OR REPLACE FUNCTION public._supplier_link_session_invitation(_session text)
RETURNS public.supplier_invitations LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE inv public.supplier_invitations;
BEGIN
  SELECT i.* INTO inv
    FROM public.supplier_link_sessions s
    JOIN public.supplier_links l ON l.id = s.link_id
    JOIN public.supplier_invitations i ON i.id = l.invitation_id
   WHERE s.token_hash = public._supplier_link_hash(coalesce(_session, ''))
     AND s.expires_at > now() AND l.expires_at > now()
     AND l.revoked_at IS NULL AND i.status <> 'cancelled';  -- a lock guards verify, not sessions already open (a leaked link must not end the supplier's work)
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This link is not valid. | هذا الرابط غير صالح.' USING ERRCODE = '42501';
  END IF;
  RETURN inv;
END $$;
REVOKE ALL ON FUNCTION public._supplier_link_session_invitation(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.supplier_link_read(_session text)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT public._supplier_invitation_read(public._supplier_link_session_invitation(_session), NULL);
$$;
REVOKE ALL ON FUNCTION public.supplier_link_read(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.supplier_link_read(text) TO service_role;

CREATE OR REPLACE FUNCTION public.supplier_link_submit(_session text, _lines jsonb, _terms jsonb, _confirm_lang text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE inv public.supplier_invitations := public._supplier_link_session_invitation(_session); res jsonb;
BEGIN
  res := public._supplier_submit_core(inv.id, NULL, inv.vendor_id, _lines, _terms, _confirm_lang);
  INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after_value)
  SELECT NULL, 'system', 'supplier_link.submitted', 'opportunity', f.opportunity_id,
         jsonb_build_object('invitation_id', inv.id, 'file_id', inv.file_id)
    FROM public.pricing_files f WHERE f.id = inv.file_id;
  RETURN res;
END $$;
REVOKE ALL ON FUNCTION public.supplier_link_submit(text, jsonb, jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.supplier_link_submit(text, jsonb, jsonb, text) TO service_role;
