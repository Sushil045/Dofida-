import { z } from "zod";
import { project, staff, user } from "../platform/access.js";
import type { Actor, Tx } from "../platform/database.js";
import { ensure, missing } from "../platform/errors.js";
import type { Registry } from "../platform/http.js";
import { audit, rateLimit } from "../platform/outbox.js";
import { digest } from "../platform/crypto.js";
import { empty, uuid } from "./catalog.js";
import { minimalSummary } from "./tracking.js";

export const deadline = z.iso.datetime({ offset: true });
const revision = z.number().int().positive();
const taskState = z.enum(["pending", "in_progress", "completed"]);
const taskInput = z.strictObject({
  title: z.string().trim().min(1).max(200),
  milestoneId: uuid.nullable().optional(),
  assigneeId: uuid.nullable().optional(),
  dueAt: deadline.nullable().optional(),
  clientVisible: z.boolean(),
});

export async function productionReadiness(tx: Tx, id: string) {
  const { rows } = await tx.query<{ funding: string | null; brief: boolean }>(
    `SELECT studio.project_production_funding($1) AS funding, EXISTS (
      SELECT 1 FROM studio.brief_submissions WHERE project_id=$1 AND completed_at IS NOT NULL
    ) AS brief`,
    [id],
  );
  const funding = rows[0]?.funding ?? "awaiting_setup";
  const brief = Boolean(rows[0]?.brief);
  const funded = funding === "verified" || funding === "not_required";
  return {
    funding,
    brief,
    ready: brief && funded,
    blockers: [...(brief ? [] : ["brief"]), ...(funded ? [] : ["payment"])],
  };
}

export async function recordProjectActivity(
  tx: Tx,
  id: string,
  kind: string,
  value?: string,
) {
  await tx.query(
    "INSERT INTO studio.project_activity(project_id,kind,value) VALUES($1,$2,$3)",
    [id, kind, value ?? null],
  );
}

function activityCursor(value: unknown) {
  if (value === undefined) return undefined;
  const parsed = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z\|[0-9a-f-]{36}$/i).safeParse(value);
  ensure(parsed.success,400,"INVALID_CURSOR","Invalid activity cursor");
  const [at,id] = parsed.data.split("|");
  ensure(z.iso.datetime().safeParse(at).success && z.uuid().safeParse(id).success,400,"INVALID_CURSOR","Invalid activity cursor");
  return { at,id };
}

async function validateTaskReferences(
  tx: Tx,
  projectId: string,
  input: z.infer<typeof taskInput>,
) {
  if (input.milestoneId) {
    const { rowCount } = await tx.query(
      `SELECT 1 FROM studio.milestones m JOIN studio.projects p
      ON p.id=m.project_id AND p.active_scope_id=m.scope_id WHERE m.id=$1 AND p.id=$2 AND m.state<>'completed'`,
      [input.milestoneId, projectId],
    );
    ensure(rowCount, 404, "NOT_FOUND", "Milestone unavailable");
  }
  if (input.assigneeId) {
    const { rowCount } = await tx.query(
      `SELECT 1 FROM studio.project_members m JOIN studio.users u ON u.id=m.user_id
      WHERE m.project_id=$1 AND m.user_id=$2 AND m.role='creative' AND m.revoked_at IS NULL AND NOT u.disabled`,
      [projectId, input.assigneeId],
    );
    ensure(rowCount, 404, "NOT_FOUND", "Assignee unavailable");
  }
}

async function lockTaskProject(tx: Tx, actor: Actor, projectId: string) {
  await project(tx, actor, projectId, "read", true);
}

function nextAction(
  work: string,
  funding: string,
  brief: boolean,
  release: string,
  reviewPending: boolean,
  canApprove: boolean,
) {
  if (work === "cancelled" || funding === "cancelled") return "cancelled";
  if (work === "on_hold") return "on_hold";
  if (release === "acknowledged") return "complete";
  if (release === "released")
    return canApprove ? "acknowledge_delivery" : "delivery_available";
  if (!brief) return "requirements_needed";
  if (funding === "awaiting_setup") return "wait_for_payment_setup";
  if (funding === "awaiting_verification")
    return "wait_for_payment_verification";
  if (reviewPending) return canApprove ? "review_work" : "review_in_progress";
  if (work === "in_review" || work === "ready_for_delivery")
    return "wait_for_release";
  return "follow_milestones";
}

// F19-03: live project events over Server-Sent Events. Events are minimal ({v,id,kind,at});
// clients fetch details through the authorized REST activity endpoint. PostgreSQL stays the source of truth.
export const eventStreamLimits = { perUser: 3, connectsPerMinute: 30, pollMs: 1000 };
const openStreams = new Map<string, number>();

export function projectWorkspaceRoutes(r: Registry) {
  r.add("GET", "/projects/:id/events", "user", empty, async c => {
    const actor = user(c.actor);
    const pid = c.params.id!;
    await c.db.tx(actor, tx => project(tx, actor, pid));
    ensure(await rateLimit(c.db, digest(c.config.secret, "project-events:" + actor.id), eventStreamLimits.connectsPerMinute, 60),
      429, "RECONNECT_LIMIT", "Too many reconnects. Wait a minute and refresh.");
    ensure((openStreams.get(actor.id) ?? 0) < eventStreamLimits.perUser, 429, "STREAM_LIMIT", "Too many open project views");
    openStreams.set(actor.id, (openStreams.get(actor.id) ?? 0) + 1);
    const { rows: [start] } = await c.db.pool.query("SELECT now() AS at");
    let since: Date = start.at, sinceId = "00000000-0000-0000-0000-000000000000", busy = false, closed = false;
    c.res.status(200);
    c.res.setHeader("Content-Type", "text/event-stream");
    c.res.setHeader("Cache-Control", "no-store");
    c.res.setHeader("X-Accel-Buffering", "no");
    c.res.flushHeaders();
    c.res.write("retry: 5000\n\n");
    const close = (reason?: string) => {
      if (closed) return;
      closed = true;
      clearInterval(timer);
      openStreams.set(actor.id, Math.max(0, (openStreams.get(actor.id) ?? 1) - 1));
      if (reason && !c.res.writableEnded) c.res.write("event: " + reason + "\ndata: {}\n\n");
      c.res.end();
    };
    const timer = setInterval(() => {
      if (busy || closed) return;
      busy = true;
      void (async () => {
        const { rowCount } = await c.db.pool.query(
          `SELECT 1 FROM studio.sessions s JOIN studio.users u ON u.id=s.user_id
           WHERE s.id=$1 AND s.expires_at>now() AND s.revoked_at IS NULL AND NOT u.disabled
             AND (s.grant_id IS NULL OR studio.tracking_grant_active(s.grant_id))`, [actor.sessionId]);
        if (!rowCount) return close("revoked");
        const rows = await c.db.tx(actor, async tx => {
          await project(tx, actor, pid);
          return (await tx.query(
            `SELECT id,kind,created_at FROM studio.project_activity
             WHERE project_id=$1 AND (created_at,id)>($2::timestamptz,$3::uuid) ORDER BY created_at,id LIMIT 50`,
            [pid, since, sinceId])).rows;
        });
        for (const row of rows) {
          c.res.write("id: " + row.id + "\ndata: " + JSON.stringify({ v: 1, id: row.id, kind: row.kind, at: row.created_at }) + "\n\n");
          since = row.created_at; sinceId = row.id;
        }
      })().catch(() => close("revoked")).finally(() => { busy = false; });
    }, eventStreamLimits.pollMs);
    c.req.on("close", () => close());
  });

  r.add("GET", "/projects/:id/activity", "user", empty, async c => {
    const actor = user(c.actor);
    const cursor = activityCursor(c.req.query.before);
    return c.db.tx(actor, async tx => {
      await project(tx, actor, c.params.id!);
      const { rows } = await tx.query(
        `SELECT id,kind,value,created_at,to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS cursor_at
         FROM studio.project_activity
         WHERE project_id=$1 AND ($2::timestamptz IS NULL OR (created_at,id)<($2::timestamptz,$3::uuid))
         ORDER BY created_at DESC,id DESC LIMIT 51`,
        [c.params.id,cursor?.at ?? null,cursor?.id ?? null],
      );
      const page = rows.slice(0,50);
      const oldest = page.at(-1);
      return { events: page.map(({ cursor_at, ...event }) => event),
        nextCursor: rows.length > 50 ? oldest.cursor_at + "|" + oldest.id : null };
    });
  });
  r.add("GET", "/projects", "user", empty, async (c) => {
    const actor = user(c.actor);
    if (actor.projectId) throw missing();
    const cursor = z.uuid().optional().safeParse(c.req.query.cursor);
    ensure(cursor.success, 400, "INVALID_CURSOR", "Project cursor is invalid");
    return c.db.tx(actor, async (tx) => {
      const { rows } = await tx.query(
        `WITH page AS MATERIALIZED (
          SELECT id,client_id,brand_id,title,status,eta_at,tracking_reference FROM studio.projects
          WHERE ($1::uuid IS NULL OR id>$1) ORDER BY id LIMIT 51
        )
        SELECT p.id,p.client_id AS "organizationId",p.brand_id AS "brandId",
          labels.organization_name AS "organizationName",labels.brand_name AS "brandName",
          p.title,p.status,p.eta_at AS "etaAt",p.tracking_reference AS "trackingReference",
          studio.project_production_funding(p.id) AS funding,
          EXISTS (SELECT 1 FROM studio.brief_submissions b WHERE b.project_id=p.id AND b.completed_at IS NOT NULL) AS brief,
          release.state AS "releaseState",studio.can_approve_project(p.id) AS "canApprove",
          EXISTS (SELECT 1 FROM studio.deliverables d
            JOIN LATERAL (SELECT id FROM studio.versions WHERE deliverable_id=d.id AND published_at IS NOT NULL
              AND withdrawn_at IS NULL AND number>=d.review_version_number ORDER BY number DESC LIMIT 1) v ON true
            WHERE d.project_id=p.id AND coalesce((SELECT a.decision FROM studio.approvals a WHERE a.version_id=v.id
                ORDER BY a.created_at DESC,a.id DESC LIMIT 1),'revoked')='revoked') AS "reviewPending"
        FROM page p LEFT JOIN LATERAL studio.project_directory_labels(p.id) labels ON true
        LEFT JOIN LATERAL (SELECT CASE WHEN acknowledged_at IS NULL THEN 'released' ELSE 'acknowledged' END AS state
          FROM studio.delivery_releases WHERE project_id=p.id AND withdrawn_at IS NULL ORDER BY number DESC LIMIT 1) release ON true
        ORDER BY p.id`,
        [cursor.data ?? null],
      );
      const projects = rows
        .slice(0, 50)
        .map(
          ({
            funding,
            brief,
            releaseState,
            canApprove,
            reviewPending,
            ...card
          }) => ({
            ...card,
            nextAction: nextAction(
              card.status,
              funding ?? "awaiting_setup",
              brief,
              releaseState,
              reviewPending,
              canApprove,
            ),
          }),
        );
      return { projects, nextCursor: rows.length > 50 ? rows[49].id : null };
    });
  });

  r.add("GET", "/projects/:id/workspace", "user", empty, async (c) => {
    const actor = user(c.actor);
    if (actor.projectId) throw missing();
    return c.db.tx(actor, async (tx) => {
      const p = await project(tx, actor, c.params.id!);
      const {
        rows: [labels],
      } = await tx.query("SELECT * FROM studio.project_directory_labels($1)", [
        p.id,
      ]);
      const readiness = await productionReadiness(tx, p.id);
      const summary = await minimalSummary(tx, p.id);
      const { rows: milestones } = await tx.query(
        `SELECT id,title,state,due_at AS "dueAt",revision FROM studio.milestones
        WHERE project_id=$1 AND scope_id=$2 ORDER BY position,id LIMIT 100`,
        [p.id, p.active_scope_id],
      );
      const { rows: tasks } = await tx.query(
        `SELECT t.id,t.title,t.state,t.due_at AS "dueAt",t.milestone_id AS "milestoneId",
          t.client_visible AS "clientVisible",coalesce(t.assignee_id=studio.actor_id(),false) AS "assignedToViewer",t.revision,
          coalesce(studio.project_access(t.project_id,'manage') OR
            (studio.is_staff() AND t.assignee_id=studio.actor_id()),false) AND NOT EXISTS (
              SELECT 1 FROM studio.milestones m WHERE m.id=t.milestone_id AND m.state='completed'
            ) AS "canUpdate"
        FROM studio.project_tasks t WHERE t.project_id=$1 AND (t.milestone_id IS NULL OR EXISTS (
          SELECT 1 FROM studio.milestones m WHERE m.id=t.milestone_id AND m.project_id=t.project_id AND m.scope_id=$2))
        ORDER BY t.due_at NULLS LAST,t.created_at,t.id LIMIT 100`,
        [p.id, p.active_scope_id],
      );
      const { rows: deliverables } = await tx.query(
        `SELECT d.id,d.title,d.work_state AS "workState",v.number AS "versionNumber",
          decision.decision AS "reviewState"
        FROM studio.deliverables d
        LEFT JOIN LATERAL (SELECT id,number FROM studio.versions WHERE deliverable_id=d.id
          AND published_at IS NOT NULL AND withdrawn_at IS NULL AND number>=d.review_version_number ORDER BY number DESC LIMIT 1) v ON true
        LEFT JOIN LATERAL (SELECT a.decision FROM studio.approvals a WHERE version_id=v.id ORDER BY created_at DESC,id DESC LIMIT 1) decision ON true
        WHERE d.project_id=$1 ORDER BY d.position,d.id LIMIT 100`,
        [p.id],
      );
      const { rows: timeline } = await tx.query(
        `SELECT id,kind,value,"at" FROM (
          SELECT id,kind,value,created_at AS "at" FROM studio.project_activity WHERE project_id=$1
          UNION ALL SELECT id,'client_update',body,published_at FROM studio.project_updates
            WHERE project_id=$1 AND visibility='client' AND published_at IS NOT NULL
        ) entries ORDER BY "at" DESC,id LIMIT 50`,
        [p.id],
      );
      const {
        rows: [release],
      } = await tx.query(
        `SELECT id,number,acknowledged_at,withdrawn_at FROM studio.delivery_releases
        WHERE project_id=$1 ORDER BY (withdrawn_at IS NULL) DESC,number DESC LIMIT 1`,
        [p.id],
      );
      const releaseState = !release
        ? "not_released"
        : release.withdrawn_at
          ? "withdrawn"
          : release.acknowledged_at
            ? "acknowledged"
            : "released";
      const {
        rows: [permission],
      } = await tx.query("SELECT studio.can_approve_project($1) AS approve", [
        p.id,
      ]);
      const { rows: [balance] } = await tx.query(
        `SELECT o.id AS "orderId", b.id AS "obligationId", o.currency,
                greatest(b.amount_minor-b.captured_minor,0)::text AS "minor",
                studio.org_role(o.client_id) IN ('buyer','billing') AS "canPay"
         FROM studio.order_items i JOIN studio.orders o ON o.id=i.order_id
         JOIN studio.payment_obligations b ON b.order_id=o.id
         WHERE i.id=$1 AND i.purpose='initial' AND o.status='confirmed'
           AND b.kind='final' AND b.status='pending'`,
        [p.order_item_id],
      );
      const recovery = c.config.deliveryRecovery;
      const checkoutReady = Boolean(balance?.canPay && balance.currency === "INR" && !actor.projectId &&
        c.config.cashfree.sandboxClientId && c.config.cashfree.sandboxSecret && c.config.cashfree.webhookSecret && recovery &&
        (await tx.query<{ id: string | null }>("SELECT studio.final_checkout_preparation($1,$2,$3,$4) AS id",
          [balance.obligationId, recovery.bucket, recovery.region, recovery.endpoint ?? null])).rows[0]?.id);
      return {
        id: p.id,
        title: p.title,
        organizationId: p.client_id,
        brandId: p.brand_id,
        organizationName: labels?.organization_name,
        brandName: labels?.brand_name,
        trackingReference: p.tracking_reference,
        workState: p.status,
        etaAt: p.eta_at,
        revision: p.revision,
        fundingState: readiness.funding,
        releaseState,
        canApprove: permission.approve,
        finalBalance: balance ? { ...balance, checkoutReady } : null,
        progressPercent: summary.progressPercent,
        milestones,
        tasks,
        deliverables,
        timeline,
        nextAction: nextAction(
          p.status,
          readiness.funding,
          readiness.brief,
          releaseState,
          deliverables.some(
            (d) => d.versionNumber !== null && (d.reviewState === null || d.reviewState === "revoked"),
          ),
          permission.approve,
        ),
      };
    });
  });

  r.add(
    "POST",
    "/staff/projects/:id/tasks",
    "staff",
    taskInput,
    async (c, d) => {
      const actor = staff(c.actor, ["owner", "manager"]);
      return c.db.tx(actor, async (tx) => {
        await lockTaskProject(tx, actor, c.params.id!);
        await validateTaskReferences(tx, c.params.id!, d);
        const { rows } = await tx.query(
          `INSERT INTO studio.project_tasks(project_id,title,milestone_id,assignee_id,due_at,client_visible)
        VALUES($1,$2,$3,$4,$5,$6) RETURNING id,revision`,
          [
            c.params.id,
            d.title,
            d.milestoneId ?? null,
            d.assigneeId ?? null,
            d.dueAt ?? null,
            d.clientVisible,
          ],
        );
        await audit(tx, actor.id, "project.task_created", rows[0].id);
        return rows[0];
      });
    },
  );

  r.add(
    "PATCH",
    "/staff/tasks/:id/status",
    "staff",
    z.strictObject({
      state: taskState,
      expectedRevision: revision,
    }),
    async (c, d) => {
      const actor = staff(c.actor);
      return c.db.tx(actor, async (tx) => {
        const task = (
          await tx.query(
            "SELECT project_id,assignee_id FROM studio.project_tasks WHERE id=$1",
            [c.params.id],
          )
        ).rows[0];
        if (
          !task ||
          (actor.role === "creative" && task.assignee_id !== actor.id)
        )
          throw missing();
        await lockTaskProject(tx, actor, task.project_id);
        const { rows } = await tx.query(
          `UPDATE studio.project_tasks t SET state=$2,revision=t.revision+1
        WHERE t.id=$1 AND t.revision=$3 AND (t.milestone_id IS NULL OR EXISTS (
          SELECT 1 FROM studio.milestones m JOIN studio.projects p ON p.id=m.project_id AND p.active_scope_id=m.scope_id
          WHERE m.id=t.milestone_id AND m.state<>'completed'))
        RETURNING id,state,revision`,
          [c.params.id, d.state, d.expectedRevision],
        );
        ensure(
          rows[0],
          409,
          "TASK_CHANGED",
          "Refresh the task or reopen its milestone before changing it",
        );
        await audit(tx, actor.id, "project.task_status_changed", rows[0].id, {
          state: d.state,
        });
        return rows[0];
      });
    },
  );

  r.add(
    "PATCH",
    "/staff/milestones/:id/deadline",
    "staff",
    z.strictObject({
      dueAt: deadline.nullable(),
      expectedRevision: revision,
      reason: z.string().trim().min(1).max(1000),
    }),
    async (c, d) => {
      const actor = staff(c.actor, ["owner", "manager"]);
      return c.db.tx(actor, async (tx) => {
        const milestone = (
          await tx.query(
            "SELECT project_id FROM studio.milestones WHERE id=$1",
            [c.params.id],
          )
        ).rows[0];
        if (!milestone) throw missing();
        await lockTaskProject(tx, actor, milestone.project_id);
        const { rows } = await tx.query(
          `UPDATE studio.milestones m SET due_at=$2,revision=m.revision+1
        FROM studio.projects p WHERE m.id=$1 AND m.revision=$3 AND p.id=m.project_id AND p.active_scope_id=m.scope_id
        RETURNING m.id,m.due_at AS "dueAt",m.revision`,
          [c.params.id, d.dueAt, d.expectedRevision],
        );
        ensure(
          rows[0],
          409,
          "MILESTONE_CHANGED",
          "Refresh the active milestone before changing its deadline",
        );
        await audit(tx, actor.id, "milestone.deadline_changed", rows[0].id, {
          reason: d.reason,
          dueAt: d.dueAt,
        });
        return rows[0];
      });
    },
  );
}


