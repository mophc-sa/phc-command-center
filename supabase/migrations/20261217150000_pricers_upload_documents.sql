-- Estimation and finance can READ every deal's files (can_read_attachments lists them) but could not
-- ADD one: the documents INSERT policy and the storage upload policy named salesperson, bd_manager,
-- sales_manager, ceo and system_admin only. Ahmed Zaid (estimation + finance) hit it on every Files
-- panel ("add / edit / delete files in all finance sections"); the same gap would have met the
-- contract cost and billing card. Widened to exactly these two roles, nothing else.
--
-- Not widened: changing or soft-deleting someone else's file stays with the uploader and the commercial
-- managers (the UPDATE policy), so a pricer replaces or deletes the files they added themselves.
DROP POLICY IF EXISTS "Documents insertable by uploader" ON public.documents;
CREATE POLICY "Documents insertable by uploader"
  ON public.documents FOR INSERT
  TO authenticated
  WITH CHECK (
    uploaded_by = (SELECT auth.uid())
    AND public.is_active_user((SELECT auth.uid()))
    AND public.has_any_role((SELECT auth.uid()),
        ARRAY['salesperson','bd_manager','sales_manager','ceo','system_admin','estimation_manager','finance_manager']::public.app_role[])
    AND deleted_at IS NULL
    AND is_legacy = FALSE
  );

DROP POLICY IF EXISTS "Attachments insertable by sales team" ON storage.objects;
CREATE POLICY "Attachments insertable by sales team"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'attachments'
    AND public.has_any_role(auth.uid(),
        ARRAY['salesperson','bd_manager','sales_manager','ceo','system_admin','estimation_manager','finance_manager']::public.app_role[])
  );
