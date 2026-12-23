-- =============================================================================
-- Standing preferences a person gives their AI assistant (Mo, 2026-12-23): short notes
-- ("start with amounts", "no long summaries"), visible to and deletable by that person.
-- The orchestrator adds them to that person's own requests only. Plus a read of how often
-- the person accepted or rejected each agent's output, so the page can suggest changes.
-- Additive; nothing existing changes.
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.ai_user_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  note text NOT NULL CHECK (length(btrim(note)) BETWEEN 3 AND 300),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ai_user_preferences_user ON public.ai_user_preferences (user_id, created_at);
ALTER TABLE public.ai_user_preferences ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_user_preferences FROM anon, authenticated;
GRANT SELECT ON public.ai_user_preferences TO authenticated;
DROP POLICY IF EXISTS "own preferences" ON public.ai_user_preferences;
CREATE POLICY "own preferences" ON public.ai_user_preferences FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) AND public.has_app_access((SELECT auth.uid())));

CREATE OR REPLACE FUNCTION public.ai_pref_add(_note text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); n uuid;
BEGIN
  IF u IS NULL OR NOT public.has_app_access(u) THEN RAISE EXCEPTION 'Not allowed | غير مسموح' USING ERRCODE = '42501'; END IF;
  IF (SELECT count(*) FROM public.ai_user_preferences WHERE user_id = u) >= 10 THEN
    RAISE EXCEPTION 'At most 10 preferences: delete one first | الحد الأقصى 10 تفضيلات: احذف واحداً أولاً' USING ERRCODE = '23514';
  END IF;
  INSERT INTO public.ai_user_preferences (user_id, note) VALUES (u, btrim(_note)) RETURNING id INTO n;
  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION public.ai_pref_delete(_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid();
BEGIN
  IF u IS NULL OR NOT public.has_app_access(u) THEN RAISE EXCEPTION 'Not allowed | غير مسموح' USING ERRCODE = '42501'; END IF;
  DELETE FROM public.ai_user_preferences WHERE id = _id AND user_id = u;
END $$;

-- The caller's own outputs of the last 90 days, by agent and decision.
CREATE OR REPLACE FUNCTION public.ai_feedback_stats()
RETURNS TABLE (agent_key text, total bigint, accepted bigint, rejected bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid();
BEGIN
  IF u IS NULL OR NOT public.has_app_access(u) THEN RAISE EXCEPTION 'Not allowed | غير مسموح' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
    SELECT o.agent_key, count(*), count(*) FILTER (WHERE o.status = 'accepted'), count(*) FILTER (WHERE o.status = 'rejected')
    FROM public.ai_agent_outputs o
    WHERE o.requested_by = u AND o.created_at > now() - interval '90 days' AND o.status <> 'superseded'
    GROUP BY o.agent_key ORDER BY count(*) DESC;
END $$;

-- The finance tag suggester's output is decided by the person who asked for it (apply = accepted, dismiss = rejected).
-- Only that agent, only the requester, only once: other agents keep the review path in sales-os-api.
CREATE OR REPLACE FUNCTION public.ai_output_decide_own(_id uuid, _decision text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid();
BEGIN
  IF u IS NULL OR NOT public.has_app_access(u) THEN RAISE EXCEPTION 'Not allowed | غير مسموح' USING ERRCODE = '42501'; END IF;
  IF _decision NOT IN ('accepted','rejected') THEN RAISE EXCEPTION 'Decision must be accepted or rejected | القرار قبول أو رفض' USING ERRCODE = '22023'; END IF;
  UPDATE public.ai_agent_outputs SET status = _decision, review_decision = _decision, reviewed_by = u, reviewed_at = now()
   WHERE id = _id AND requested_by = u AND agent_key = 'ledger_tag_suggester' AND status = 'pending_review';
END $$;

REVOKE ALL ON FUNCTION public.ai_pref_add(text), public.ai_pref_delete(uuid), public.ai_feedback_stats(), public.ai_output_decide_own(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ai_pref_add(text), public.ai_pref_delete(uuid), public.ai_feedback_stats(), public.ai_output_decide_own(uuid, text) TO authenticated;
