import { z } from "zod";
import { randomUUID } from "node:crypto";
import type { Registry, Context } from "../platform/http.js";
import type { Tx } from "../platform/database.js";
import { digest, token } from "../platform/crypto.js";
import { ensure } from "../platform/errors.js";
import { staff, project } from "../platform/access.js";
import { rateLimit, audit } from "../platform/outbox.js";
import { createTracking } from "./orders.js";
import { empty, uuid } from "./catalog.js";

export async function minimalSummary(tx: Tx, projectId: string) {
  const p = (
    await tx.query(
      "SELECT status,active_scope_id FROM studio.projects WHERE id=$1",
      [projectId],
    )
  ).rows[0];
  ensure(p, 404, "NOT_FOUND", "Project not found");
  const weights = (
    await tx.query(
      `SELECT coalesce(sum(weight),0)::int AS total,coalesce(sum(weight) FILTER(WHERE state='completed'),0)::int AS complete FROM studio.milestones WHERE scope_id=$1`,
      [p.active_scope_id],
    )
  ).rows[0];
  const counts = (
    await tx.query(
      `SELECT count(*)::int AS total,count(*) FILTER(WHERE work_state='completed')::int AS complete FROM studio.deliverables WHERE project_id=$1`,
      [projectId],
    )
  ).rows[0];
  const latest = (
    await tx.query(
      `SELECT max(published_at) AS at FROM studio.project_updates WHERE project_id=$1 AND visibility='client' AND published_at IS NOT NULL`,
      [projectId],
    )
  ).rows[0];
  const messages: Record<string, string> = {
    awaiting_requirements: "Waiting for the project requirements.",
    queued: "Your project is queued.",
    in_progress: "Creative work is underway.",
    in_review: "Work is ready for review.",
    ready_for_delivery: "Preparing final delivery.",
    delivered: "Final work has been delivered.",
    completed: "The project is complete.",
    on_hold: "Your project is temporarily on hold.",
    cancelled: "The project was cancelled.",
  };
  return {
    stage: p.status,
    progressPercent: weights.total
      ? Math.floor((weights.complete / weights.total) * 100)
      : null,
    completedCount: counts.complete,
    totalCount: counts.total,
    lastUpdatedAt: latest.at,
    safeStageSummary: messages[p.status],
  };
}
async function trackingSession(c: Context, tx: Tx) {
  const raw =
    c.req.cookies?.[(c.config.production ? "__Host-" : "") + "studio_track"];
  ensure(
    typeof raw === "string" && raw.length < 150,
    401,
    "TRACKING_REQUIRED",
    "Enter your tracking code",
  );
  const row = (
    await tx.query(
      `SELECT * FROM studio.find_tracking_session($1)`,
      [digest(c.config.secret, raw)],
    )
  ).rows[0];
  ensure(row, 401, "TRACKING_REQUIRED", "Tracking access is expired");
  return row;
}
export function trackingRoutes(r: Registry) {
  r.add(
    "POST",
    "/tracking/exchange",
    "public",
    z.strictObject({ code: z.string().regex(/^TRK_[A-Za-z0-9_-]{43}$/) }),
    async (c, d) => {
      ensure(
        await rateLimit(
          c.db,
          "tracking:" + digest(c.config.secret, c.req.ip ?? "unknown"),
          10,
          60,
        ),
        429,
        "RATE_LIMITED",
        "Try again later",
      );
      const raw = token();
      await c.db.tx(undefined, async (tx) => {
        const grant = (
          await tx.query(
            "SELECT studio.find_tracking_grant($1) AS id",
            [digest(c.config.secret, d.code)],
          )
        ).rows[0];
        ensure(
          grant?.id,
          401,
          "INVALID_TRACKING",
          "Tracking code is invalid or expired",
        );
        await tx.query(
          `INSERT INTO studio.tracking_sessions(grant_id,token_digest,expires_at) VALUES($1,$2,now()+interval '15 minutes')`,
          [grant.id, digest(c.config.secret, raw)],
        );
      }, 'tracking_summary');
      c.res.cookie(
        (c.config.production ? "__Host-" : "") + "studio_track",
        raw,
        {
          httpOnly: true,
          secure: c.config.production,
          sameSite: "lax",
          path: "/",
          maxAge: 900000,
        },
      );
      return { access: "summary", expiresIn: 900 };
    },
  );
  r.add("GET", "/tracking/summary", "public", empty, async (c) =>
    c.db.tx(undefined, async (tx) => {
      const session = await trackingSession(c, tx);
      await tx.query(`SELECT set_config('studio.project_id',$1,true)`, [
        session.project_id,
      ]);
      return minimalSummary(tx, session.project_id);
    }, 'tracking_summary'),
  );
  r.add(
    "POST",
    "/staff/projects/:id/tracking/rotate",
    "staff",
    empty,
    async (c) => {
      const a = staff(c.actor, ["owner", "manager"]);
      return c.db.tx(a, async (tx) => {
        const p = await project(tx, a, c.params.id!, "read", true);
        const recipient = (
          await tx.query(
            "SELECT studio.tracking_rotation_recipient($1) AS email",
            [p.id],
          )
        ).rows[0];
        ensure(recipient?.email,404,"NOT_FOUND","Tracking recipient is unavailable");
        await createTracking(
          tx,
          c,
          p.id,
          recipient.email,
          "tracking-rotate:" + randomUUID(),
          true,
        );
        await audit(tx, a.id, "tracking.rotated", p.id);
        return { rotated: true };
      });
    },
  );
  r.add("DELETE", "/staff/projects/:id/tracking", "staff", empty, async (c) => {
    const a = staff(c.actor, ["owner", "manager"]);
    return c.db.tx(a, async (tx) => {
      await project(tx, a, c.params.id!);
      await tx.query(
        "UPDATE studio.tracking_grants SET revoked_at=now() WHERE project_id=$1",
        [c.params.id],
      );
      await audit(tx, a.id, "tracking.revoked", c.params.id);
      return { revoked: true };
    });
  });
}
