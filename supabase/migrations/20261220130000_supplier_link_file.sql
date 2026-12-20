-- Supplier link, slice 2: where the bytes of a request file are, for the Edge Function only.
-- Same checks as _supplier_portal_file_location (live request, document not deleted, exact object
-- version sent), but the request comes from a link session, not a supplier account. Audited with
-- no user. Returns the neutral name, never the original file name.
CREATE OR REPLACE FUNCTION public.supplier_link_file_location(_session text, _file_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE inv public.supplier_invitations := public._supplier_link_session_invitation(_session);
        sf public.supplier_invitation_files := public._supplier_portal_file_checked(inv, _file_id);
        opp uuid; sz bigint;
BEGIN
  SELECT f.opportunity_id INTO opp FROM public.pricing_files f WHERE f.id = inv.file_id;
  SELECT (o.metadata->>'size')::bigint INTO sz FROM storage.objects o
   WHERE o.bucket_id = sf.storage_bucket AND o.name = sf.storage_path;
  INSERT INTO public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after_value)
  VALUES (NULL, 'system', 'supplier_link.file_downloaded', 'opportunity', opp,
          jsonb_build_object('invitation_id', inv.id, 'file_id', sf.id, 'document_id', sf.document_id));
  RETURN jsonb_build_object('bucket', sf.storage_bucket, 'path', sf.storage_path, 'name', sf.display_name,
                            'mime_type', sf.mime_type, 'size_bytes', sz,
                            'object_version', sf.object_version, 'object_updated_at', sf.object_updated_at);
END $$;
REVOKE ALL ON FUNCTION public.supplier_link_file_location(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.supplier_link_file_location(text, uuid) TO service_role;
