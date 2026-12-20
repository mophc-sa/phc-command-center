import { supabase } from "@/integrations/supabase/client";
import { type AppRole, ALL_ROLES } from "@/lib/roles";
import { getLocalUser } from "@/lib/auth-user";

export { type AppRole, ALL_ROLES };

export type UserStatus = "pending_approval" | "active" | "suspended" | "deleted";

export type TeamMember = {
  id: string;
  email: string | null;
  full_name: string | null;
  roles: AppRole[];
  status: UserStatus;
};

export type PendingUser = {
  id: string;
  email: string | null;
  full_name: string | null;
  created_at: string;
};

async function currentUserId(): Promise<string | null> {
  const { data } = await getLocalUser();
  return data.user?.id ?? null;
}

async function audit(action: string, entityId: string, after: unknown) {
  const actor = await currentUserId();
  await supabase.from("audit_log").insert({
    actor_id: actor,
    actor_type: "user",
    action,
    entity_type: "user_role",
    entity_id: entityId,
    after_value: after as never,
  });
}

export async function listTeam(): Promise<TeamMember[]> {
  const [{ data: profiles, error: pErr }, { data: rolesRows, error: rErr }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, email, full_name, status")
      // pending_approval accounts have their own dedicated panel
      // (listPendingUsers below) with an Approve/Reject flow. Active,
      // suspended, and deleted accounts all belong here — excluding
      // suspended/deleted made the admin-settings Activate button
      // unreachable for any account that had been suspended, since the
      // row itself never rendered (found via a real support case: a
      // suspended account had no way to be reactivated from the UI).
      .neq("status", "pending_approval")
      .order("full_name", { ascending: true, nullsFirst: false }),
    supabase.from("user_roles").select("user_id, role"),
  ]);
  if (pErr) throw pErr;
  if (rErr) throw rErr;
  const byUser = new Map<string, AppRole[]>();
  for (const r of rolesRows ?? []) {
    const arr = byUser.get(r.user_id) ?? [];
    arr.push(r.role as AppRole);
    byUser.set(r.user_id, arr);
  }
  return (profiles ?? []).map((p) => ({
    id: p.id,
    email: p.email,
    full_name: p.full_name,
    roles: byUser.get(p.id) ?? [],
    status: (p.status ?? "active") as UserStatus,
  }));
}

export async function listPendingUsers(): Promise<PendingUser[]> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, created_at")
    .eq("status", "pending_approval")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((p) => ({
    id: p.id,
    email: p.email,
    full_name: p.full_name,
    created_at: p.created_at,
  }));
}

export async function approveUser(userId: string, role: AppRole): Promise<void> {
  const { error } = await supabase
    .from("profiles")
    .update({ status: "active" })
    .eq("id", userId);
  if (error) throw error;
  // Grant the chosen role — reuse existing grantRole (includes audit)
  await grantRole(userId, role);
  await audit("user.approved", userId, { role });
}

export async function rejectUser(userId: string): Promise<void> {
  const { error } = await supabase
    .from("profiles")
    .update({ status: "suspended" })
    .eq("id", userId);
  if (error) throw error;
  await audit("user.rejected", userId, { status: "suspended" });
}

export async function suspendUser(userId: string): Promise<void> {
  const { error } = await supabase
    .from("profiles")
    .update({ status: "suspended" })
    .eq("id", userId);
  if (error) throw error;
  await audit("user.suspended", userId, { status: "suspended" });
}

export async function activateUser(userId: string): Promise<void> {
  const { error } = await supabase
    .from("profiles")
    .update({ status: "active" })
    .eq("id", userId);
  if (error) throw error;
  await audit("user.activated", userId, { status: "active" });
}

// Distinct from suspend: a separate, system_admin-only action (enforced
// server-side too — see protect_delete_user_status() trigger). Soft-delete
// only (sets status = 'deleted', same login-blocking effect as suspended —
// see is_active_user() and route.tsx) — no CRM record the account owns is
// touched or reassigned, preserving financial/administrative history per
// the client spec's explicit preference for soft-delete over hard delete.
export async function deleteUserAccount(userId: string): Promise<void> {
  const { error } = await supabase
    .from("profiles")
    .update({ status: "deleted" })
    .eq("id", userId);
  if (error) throw error;
  await audit("user.deleted", userId, { status: "deleted" });
}

// Informational count only (not a block) shown in the delete confirm
// dialog, so an admin knows how many active records this account owns
// before deciding whether to reassign them first.
export async function countOwnedActiveRecords(userId: string): Promise<number> {
  const [companies, opportunities, rfqs, tenders] = await Promise.all([
    supabase.from("companies").select("id", { count: "exact", head: true }).eq("account_owner_id", userId),
    supabase.from("opportunities").select("id", { count: "exact", head: true }).eq("owner_id", userId),
    supabase.from("rfqs").select("id", { count: "exact", head: true }).eq("sales_owner_id", userId).is("archived_at", null),
    supabase.from("tenders").select("id", { count: "exact", head: true }).eq("tender_owner_id", userId).is("archived_at", null),
  ]);
  return (companies.count ?? 0) + (opportunities.count ?? 0) + (rfqs.count ?? 0) + (tenders.count ?? 0);
}

export async function grantRole(userId: string, role: AppRole) {
  const { data, error } = await supabase
    .from("user_roles")
    .insert({ user_id: userId, role })
    .select()
    .single();
  if (error) throw error;
  await audit("role.granted", userId, { role });
  return data;
}

export async function revokeRole(userId: string, role: AppRole) {
  const { error } = await supabase
    .from("user_roles")
    .delete()
    .eq("user_id", userId)
    .eq("role", role);
  if (error) throw error;
  await audit("role.revoked", userId, { role });
}
