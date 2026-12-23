BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;
SELECT no_plan();
INSERT INTO auth.users(id,email) VALUES ('c4000000-0000-4000-8000-000000000001','pref-a@phc-sa.com'),('c4000000-0000-4000-8000-000000000002','pref-b@phc-sa.com');
UPDATE public.profiles SET status='active' WHERE id IN (SELECT id FROM auth.users WHERE email LIKE 'pref-%');
INSERT INTO public.user_roles(user_id,role) VALUES ('c4000000-0000-4000-8000-000000000001','salesperson'),('c4000000-0000-4000-8000-000000000002','salesperson');
INSERT INTO public.ai_agent_outputs(trace_id,agent_key,output_type,requested_by,status,structured_output) VALUES
 (gen_random_uuid(),'smart_followup_draft','draft','c4000000-0000-4000-8000-000000000001','accepted','{}'),
 (gen_random_uuid(),'smart_followup_draft','draft','c4000000-0000-4000-8000-000000000001','rejected','{}'),
 (gen_random_uuid(),'smart_followup_draft','draft','c4000000-0000-4000-8000-000000000001','superseded','{}'),
 ('c4aaaaaa-0000-4000-8000-000000000001','ledger_tag_suggester','recommendation','c4000000-0000-4000-8000-000000000001','pending_review','{}'),
 (gen_random_uuid(),'smart_followup_draft','draft','c4000000-0000-4000-8000-000000000001','pending_review','{}'),
 (gen_random_uuid(),'project_radar','recommendation','c4000000-0000-4000-8000-000000000002','accepted','{}');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"c4000000-0000-4000-8000-000000000001","aal":"aal2"}',true);
SELECT lives_ok($$SELECT public.ai_pref_add('Start with the amounts')$$, 'a person adds a preference');
SELECT throws_ok($$SELECT public.ai_pref_add('x')$$, '23514', NULL, 'too short is refused');
SELECT is((SELECT count(*) FROM public.ai_user_preferences), 1::bigint, 'sees own preference');
SELECT lives_ok($$SELECT public.ai_pref_add('Short summaries '||g) FROM generate_series(1,9) g$$, 'up to ten');
SELECT throws_ok($$SELECT public.ai_pref_add('One too many')$$, '23514', NULL, 'the eleventh is refused');
SELECT is((SELECT count(*) FROM public.ai_feedback_stats() WHERE agent_key='smart_followup_draft' AND total=3 AND accepted=1 AND rejected=1), 1::bigint, 'stats: own outputs only, superseded left out');
SELECT is((SELECT count(*) FROM public.ai_feedback_stats() WHERE agent_key='project_radar'), 0::bigint, 'another person''s outputs are not counted');

SELECT set_config('request.jwt.claims','{"sub":"c4000000-0000-4000-8000-000000000002","aal":"aal2"}',true);
SELECT is((SELECT count(*) FROM public.ai_user_preferences), 0::bigint, 'another person sees none');
SELECT lives_ok($$SELECT public.ai_pref_delete(id) FROM (SELECT id FROM public.ai_user_preferences) s$$, 'delete of others is a no-op');
SELECT set_config('request.jwt.claims','{"sub":"c4000000-0000-4000-8000-000000000001","aal":"aal2"}',true);
SELECT is((SELECT count(*) FROM public.ai_user_preferences), 10::bigint, 'still ten');
SELECT lives_ok($$SELECT public.ai_pref_delete((SELECT id FROM public.ai_user_preferences LIMIT 1))$$, 'owner deletes');
SELECT is((SELECT count(*) FROM public.ai_user_preferences), 9::bigint, 'nine left');
SELECT lives_ok($$SELECT public.ai_output_decide_own((SELECT id FROM public.ai_agent_outputs WHERE trace_id='c4aaaaaa-0000-4000-8000-000000000001'),'accepted')$$, 'the requester decides a tag-suggester output');
RESET ROLE;
SELECT is((SELECT status FROM public.ai_agent_outputs WHERE trace_id='c4aaaaaa-0000-4000-8000-000000000001'), 'accepted', 'recorded as accepted');
SET LOCAL ROLE authenticated;
SELECT lives_ok($$SELECT public.ai_output_decide_own((SELECT id FROM public.ai_agent_outputs WHERE trace_id='c4aaaaaa-0000-4000-8000-000000000001'),'rejected')$$, 'a second decision is a no-op');
RESET ROLE;
SELECT is((SELECT status FROM public.ai_agent_outputs WHERE trace_id='c4aaaaaa-0000-4000-8000-000000000001'), 'accepted', 'still accepted');
SELECT is((SELECT count(*) FROM public.ai_agent_outputs WHERE status='pending_review' AND agent_key='smart_followup_draft'), 1::bigint, 'other agents are never decided through this path');
SET LOCAL ROLE authenticated;
SELECT public.ai_output_decide_own((SELECT id FROM public.ai_agent_outputs WHERE agent_key='smart_followup_draft' AND status='pending_review'),'accepted');
RESET ROLE;
SELECT is((SELECT count(*) FROM public.ai_agent_outputs WHERE status='pending_review' AND agent_key='smart_followup_draft'), 1::bigint, 'a smart_followup_draft stays pending');
SET LOCAL ROLE anon;
SELECT throws_ok($$SELECT public.ai_pref_add('anon try')$$, '42501', NULL, 'anon cannot');
RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
