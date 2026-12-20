import { supabase } from "@/integrations/supabase/client";

/**
 * The signed-in user, read from the stored session — no network.
 *
 * The auth server's `getUser` lookup is asked every time it is called. The
 * project is in Tokyo and our users are in Saudi Arabia, so that one lookup
 * costs ~0.4s before an action even starts. Actions only need the id to stamp
 * `actor_id` / `created_by`; the database re-checks identity from the request's
 * JWT (`auth.uid()` in RLS), so a stale local copy cannot buy anything.
 *
 * Route guards that decide who may enter a screen keep the server lookup.
 * Same `{ data: { user } }` shape, so call sites change by one name.
 */
export async function getLocalUser() {
  const { data } = await supabase.auth.getSession();
  return { data: { user: data.session?.user ?? null } };
}
