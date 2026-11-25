import type { Actor, Tx } from "./database.js";
import { ensure, missing } from "./errors.js";
export function user(actor: Actor | undefined): Actor {
  ensure(actor, 401, "AUTH_REQUIRED", "Sign in to continue");
  return actor;
}
export function staff(
  actor: Actor | undefined,
  roles: string[] = ["owner", "manager", "creative"],
): Actor {
  const a = user(actor);
  ensure(
    !a.projectId && a.mfa && roles.includes(a.role),
    403,
    "FORBIDDEN",
    "This action requires authorized staff access and MFA",
  );
  return a;
}
export function recent(actor: Actor) {
  ensure(
    Date.now() - actor.authenticatedAt.getTime() < 600000,
    403,
    "REAUTH_REQUIRED",
    "Sign in again before this action",
  );
}
export async function pinOrganization(tx: Tx, verifiedOrganizationId: string) {
  await tx.query("SELECT set_config('studio.organization_id',$1,true)", [verifiedOrganizationId]);
}

export async function project(
  tx: Tx,
  actor: Actor,
  id: string,
  action: "read" | "edit" | "approve" = "read",
  lock = false,
) {
  const row = (
    await tx.query("SELECT * FROM studio.projects WHERE id=$1" + (lock ? " FOR UPDATE" : ""), [id])
  ).rows[0];
  if (!row) throw missing();
  await pinOrganization(tx,row.client_id);
  if (action !== "read") {
    const result = await tx.query<{ allowed: boolean }>("SELECT studio.project_access($1,$2) AS allowed", [id,action]);
    ensure(result.rows[0]?.allowed, 403, "FORBIDDEN", "Project permission is required");
  }
  return row;
}
export async function buyerClient(tx: Tx, actor: Actor, clientId?: string) {
  ensure(
    !actor.projectId,
    403,
    "FORBIDDEN",
    "Tracking access cannot purchase or browse billing",
  );
  const result = await tx.query(
    `SELECT client_id FROM studio.client_members WHERE user_id=$1 AND role='buyer' AND revoked_at IS NULL ${clientId ? "AND client_id=$2" : ""} ORDER BY client_id LIMIT 1`,
    clientId ? [actor.id, clientId] : [actor.id],
  );
  ensure(
    result.rowCount,
    403,
    "BUYER_REQUIRED",
    "A verified buyer is required",
  );
  return result.rows[0].client_id as string;
}
