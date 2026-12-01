-- =============================================================================
-- Mo / Marie, 2026-12-01: merge a duplicate account into the original.
-- "Mark duplicate" only flagged a pair (and asked for a raw id); resolving the
-- group as "merged" changed a status and moved nothing. This moves every link
-- from the duplicate to the original — every foreign key that points at
-- companies — then archives the duplicate (not deleted). Each move is counted
-- in the audit log with the duplicate's before-image, so it can be traced.
-- Commercial managers and system admins only.
-- =============================================================================
CREATE OR REPLACE FUNCTION public.merge_company(_from uuid, _into uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _fk record;
  _n int;
  _moved jsonb := '{}'::jsonb;
  _before jsonb;
BEGIN
  IF _uid IS NOT NULL AND NOT (public.is_commercial_manager(_uid) OR public.has_any_role(_uid, ARRAY['system_admin']::public.app_role[])) THEN
    RAISE EXCEPTION 'Only a sales manager can merge accounts' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _from IS NULL OR _into IS NULL OR _from = _into THEN
    RAISE EXCEPTION 'Pick two different accounts' USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.companies WHERE id = _into AND archived_at IS NULL) THEN
    RAISE EXCEPTION 'The account to keep is missing or archived' USING ERRCODE = 'check_violation';
  END IF;
  SELECT to_jsonb(c) INTO _before FROM public.companies c WHERE c.id = _from;
  IF _before IS NULL THEN
    RAISE EXCEPTION 'The duplicate account was not found' USING ERRCODE = 'check_violation';
  END IF;

  -- Every column that references companies(id), whatever table it is in.
  FOR _fk IN
    SELECT k.conrelid::regclass AS tbl, a.attname AS col
      FROM pg_constraint k
      JOIN pg_attribute a ON a.attrelid = k.conrelid AND a.attnum = ANY (k.conkey)
     WHERE k.confrelid = 'public.companies'::regclass AND k.contype = 'f'
  LOOP
    EXECUTE format('UPDATE %s SET %I = $1 WHERE %I = $2', _fk.tbl, _fk.col, _fk.col) USING _into, _from;
    GET DIAGNOSTICS _n = ROW_COUNT;
    IF _n > 0 THEN _moved := _moved || jsonb_build_object(_fk.tbl::text || '.' || _fk.col, _n); END IF;
  END LOOP;

  UPDATE public.companies
     SET archived_at = now(), archived_by = _uid, archive_reason = 'Merged into ' || _into
   WHERE id = _from;

  INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, before_value, after_value)
  VALUES (_uid, CASE WHEN _uid IS NULL THEN 'system' ELSE 'user' END, 'company.merged', 'company', _from,
          _before, jsonb_build_object('merged_into', _into, 'moved', _moved));
  RETURN jsonb_build_object('merged_into', _into, 'moved', _moved);
END $$;
REVOKE ALL ON FUNCTION public.merge_company(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.merge_company(uuid, uuid) TO authenticated;
