import { z } from "zod";
import type { Registry } from "../platform/http.js";
import type { Tx } from "../platform/database.js";
import { user, project, staff, recent } from "../platform/access.js";
import { empty, uuid,scopeSchema } from "./catalog.js";
import { ensure, missing } from "../platform/errors.js";
import { audit } from "../platform/outbox.js";
import { minimalSummary } from "./tracking.js";
import { deadline, productionReadiness, recordProjectActivity } from "./project-workspace.js";
export async function readiness(tx: Tx, id: string) {
  const result = (
    await tx.query(
      `SELECT * FROM studio.project_ready($1)`,
      [id],
    )
  ).rows[0];
  ensure(result, 404, "NOT_FOUND", "Project not found");
  return {
    ready: result.brief_ready && result.paid,
    blockers: [
      ...(!result.brief_ready ? ["brief"] : []),
      ...(!result.paid ? ["payment"] : []),
    ],
  };
}
export function projectRoutes(r: Registry) {
  r.add('PUT','/staff/scope-revisions/:id/milestones','staff',z.strictObject({milestones:z.array(z.strictObject({title:z.string().min(1).max(200),criteria:z.string().min(1).max(2000),weight:z.number().int().min(1).max(10000),deliverableIds:z.array(uuid).max(100)})).min(1).max(50)}),async(c,d)=>{const a=staff(c.actor,['owner','manager']);return c.db.tx(a,async tx=>{
    const scope=(await tx.query('SELECT * FROM studio.scope_revisions WHERE id=$1',[c.params.id])).rows[0];if(!scope)throw missing();
    await project(tx,a,scope.project_id);await tx.query('SELECT id FROM studio.projects WHERE id=$1 FOR UPDATE',[scope.project_id]);
    const current=(await tx.query('SELECT status FROM studio.scope_revisions WHERE id=$1 FOR UPDATE',[scope.id])).rows[0];ensure(current.status==='draft',409,'SCOPE_CLOSED','Only a draft scope can be edited');
    await tx.query('DELETE FROM studio.milestone_deliverables WHERE milestone_id IN(SELECT id FROM studio.milestones WHERE scope_id=$1)',[scope.id]);await tx.query('DELETE FROM studio.milestones WHERE scope_id=$1',[scope.id]);
    const rows=[];for(const [position,m] of d.milestones.entries()){
      const row=(await tx.query('INSERT INTO studio.milestones(project_id,scope_id,position,weight,title,criteria) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,title,weight',[scope.project_id,scope.id,position,m.weight,m.title,m.criteria])).rows[0];
      for(const id of new Set(m.deliverableIds))await tx.query('INSERT INTO studio.milestone_deliverables(project_id,milestone_id,deliverable_id) VALUES($1,$2,$3)',[scope.project_id,row.id,id]);rows.push(row);
    }
    await audit(tx,a.id,'scope.draft_updated',scope.id);return {id:scope.id,milestones:rows};
  });});
  r.add("GET", "/projects/:id", "user", empty, async (c) => {
    const a = user(c.actor);
    return c.db.tx(a, async (tx) => {
      const p = await project(tx, a, c.params.id!);
      return {
        id: p.id,
        title: p.title,
        status: p.status,
        etaAt: p.eta_at,
        revision: p.revision,
        progress: await minimalSummary(tx, p.id),
        ...(a.projectId ? {} : { readiness: await productionReadiness(tx, p.id) }),
      };
    });
  });
  r.add("GET", "/staff/projects", "staff", empty, async (c) => {
    const a = staff(c.actor);
    return c.db.tx(
      a,
      async (tx) =>
        (
          await tx.query(
            "SELECT id,title,status,revision,eta_at FROM studio.projects ORDER BY updated_at DESC,id LIMIT 100",
          )
        ).rows,
    );
  });
  r.add(
    "POST",
    "/staff/projects/:id/members",
    "staff",
    z.strictObject({
      userId: uuid,
      role: z.enum(["creative", "editor", "approver", "viewer"]),
      reason: z.string().trim().min(5).max(1000),
    }),
    async (c, d) => {
      const a = staff(c.actor, ["owner", "manager"]);
      recent(a);
      ensure(d.userId !== a.id, 403, "SELF_ASSIGNMENT_FORBIDDEN", "Ask another authorized staff member to change your assignment");
      return c.db.tx(a, async (tx) => {
        const targetProject = await project(tx, a, c.params.id!);
        ensure(
          (
            await tx.query(
              `SELECT id FROM studio.users WHERE id=$1 AND NOT disabled AND
               (($2='creative' AND role='creative') OR ($2<>'creative' AND role='customer' AND EXISTS (
                 SELECT 1 FROM studio.client_members WHERE client_id=$3 AND user_id=$1 AND revoked_at IS NULL
               )))`,
              [d.userId, d.role, targetProject.client_id],
            )
          ).rowCount,
          404,
          "NOT_FOUND",
          "Member not found",
        );
        await tx.query(
          "INSERT INTO studio.project_members(project_id,user_id,role) VALUES($1,$2,$3) ON CONFLICT(project_id,user_id) DO UPDATE SET role=EXCLUDED.role,revoked_at=NULL",
          [c.params.id, d.userId, d.role],
        );
        await audit(tx, a.id, "project.member_granted", c.params.id, {
          userId: d.userId,
          role: d.role,
          reason: d.reason,
        });
        return { assigned: true };
      });
    },
  );
  r.add(
    "DELETE",
    "/staff/projects/:id/members/:userId",
    "staff",
    z.strictObject({ reason: z.string().trim().min(5).max(1000) }),
    async (c, d) => {
      const a = staff(c.actor, ["owner", "manager"]);
      recent(a);
      return c.db.tx(a, async (tx) => {
        await project(tx, a, c.params.id!);
        await tx.query(
          "UPDATE studio.project_members SET revoked_at=now() WHERE project_id=$1 AND user_id=$2 AND revoked_at IS NULL",
          [c.params.id, c.params.userId],
        );
        await audit(tx, a.id, "project.member_revoked", c.params.id, {
          userId: c.params.userId,
          reason: d.reason,
        });
        return { revoked: true };
      });
    },
  );
  r.add(
    "POST",
    "/staff/projects/:id/transitions",
    "staff",
    z.strictObject({
      status: z.enum(["queued", "in_progress", "in_review", "on_hold"]),
      expectedRevision: z.number().int().positive(),
      reason: z.string().min(1).max(1000),
    }),
    async (c, d) => {
      const a = staff(c.actor, ["owner", "manager"]);
      return c.db.tx(a, async (tx) => {
        const p = await project(tx, a, c.params.id!, "read", true);
        ensure(
          p.revision === d.expectedRevision,
          409,
          "STALE_REVISION",
          "Refresh the project before changing its state",
        );
        const next: Record<string, string[]> = {
          awaiting_requirements: ["queued", "on_hold"],
          queued: ["in_progress", "on_hold"],
          in_progress: ["in_review", "on_hold"],
          in_review: ["in_progress", "on_hold"],
          on_hold: [p.prior_status],
        };
        ensure(
          next[p.status]?.includes(d.status),
          409,
          "INVALID_TRANSITION",
          "This project transition is not allowed",
        );
        if (["queued", "in_progress"].includes(d.status))
          ensure(
            (await productionReadiness(tx, p.id)).ready,
            409,
            "PROJECT_NOT_READY",
            "Required payment or brief is missing",
          );
        const row = (
          await tx.query(
            `UPDATE studio.projects SET status=$2,prior_status=CASE WHEN $2='on_hold' THEN status ELSE NULL END,revision=revision+1,updated_at=now() WHERE id=$1 AND revision=$3 RETURNING id,status,revision`,
            [p.id, d.status, d.expectedRevision],
          )
        ).rows[0];
        ensure(row, 409, "STALE_REVISION", "Project changed");
        await recordProjectActivity(tx,p.id,"stage_changed",d.status);
        await audit(tx, a.id, "project.transition", p.id, {
          status: d.status,
          reason: d.reason,
        });
        return row;
      });
    },
  );
  r.add(
    "POST",
    "/staff/projects/:id/eta",
    "staff",
    z.strictObject({
      eta: deadline.nullable(),
      expectedRevision: z.number().int().positive(),
      reason: z.string().min(1).max(1000),
    }),
    async (c, d) => {
      const a = staff(c.actor, ["owner", "manager"]);
      return c.db.tx(a, async (tx) => {
        await project(tx, a, c.params.id!);
        const row = (
          await tx.query(
            "UPDATE studio.projects SET eta_at=$2,revision=revision+1 WHERE id=$1 AND revision=$3 RETURNING id,eta_at,revision",
            [c.params.id, d.eta, d.expectedRevision],
          )
        ).rows[0];
        ensure(row, 409, "STALE_REVISION", "Project changed");
        await recordProjectActivity(tx,c.params.id!,"eta_changed");
        await audit(tx, a.id, "project.eta_changed", c.params.id, {
          eta: d.eta,
          reason: d.reason,
        });
        return row;
      });
    },
  );
  r.add(
    "POST",
    "/staff/projects/:id/scope-revisions",
    "staff",
    z.strictObject({
      reason: z.string().min(1).max(1000),
      milestones: z
        .array(
          z.strictObject({
            title: z.string().min(1).max(200),
            criteria: z.string().min(1).max(2000),
            weight: z.number().int().min(1).max(10000),
            deliverableIds: z.array(uuid).max(100),
          }),
        )
        .min(1)
        .max(50),
    }),
    async (c, d) => {
      const a = staff(c.actor, ["owner", "manager"]);
      return c.db.tx(a, async (tx) => {
        await project(tx, a, c.params.id!);
        await tx.query(
          "SELECT id FROM studio.projects WHERE id=$1 FOR UPDATE",
          [c.params.id],
        );
        const row = (
          await tx.query(
            `INSERT INTO studio.scope_revisions(project_id,number,reason) SELECT $1,coalesce(max(number),0)+1,$2 FROM studio.scope_revisions WHERE project_id=$1 RETURNING id,number`,
            [c.params.id, d.reason],
          )
        ).rows[0];
        const milestones = [];
        for (const [position, m] of d.milestones.entries()) {
          const milestone = (
            await tx.query(
              "INSERT INTO studio.milestones(project_id,scope_id,position,weight,title,criteria) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,title,weight",
              [c.params.id, row.id, position, m.weight, m.title, m.criteria],
            )
          ).rows[0];
          for (const id of new Set(m.deliverableIds))
            await tx.query(
              "INSERT INTO studio.milestone_deliverables(project_id,milestone_id,deliverable_id) VALUES($1,$2,$3)",
              [c.params.id, milestone.id, id],
            );
          milestones.push(milestone);
        }
        return { ...row, milestones };
      });
    },
  );
  r.add(
    "POST",
    "/staff/scope-revisions/:id/activate",
    "staff",
    empty,
    async (c) => {
      const a = staff(c.actor, ["owner", "manager"]);
      return c.db.tx(a, async (tx) => {
        const scope = (
          await tx.query("SELECT * FROM studio.scope_revisions WHERE id=$1", [
            c.params.id,
          ])
        ).rows[0];
        if (!scope) throw missing();
        await tx.query(
          "SELECT id FROM studio.projects WHERE id=$1 FOR UPDATE",
          [scope.project_id],
        );
        ensure(
          (await tx.query('SELECT status FROM studio.scope_revisions WHERE id=$1 FOR UPDATE',[scope.id])).rows[0].status === "draft",
          409,
          "SCOPE_CLOSED",
          "Scope is already activated",
        );
        const total = (
          await tx.query(
            "SELECT sum(weight)::int AS total FROM studio.milestones WHERE scope_id=$1",
            [scope.id],
          )
        ).rows[0].total;
        ensure(
          total === 10000,
          422,
          "INVALID_WEIGHTS",
          "Milestone weights must total 10000",
        );
        ensure(
          !(
            await tx.query(
              `SELECT 1 FROM studio.project_change_orders c JOIN studio.order_items i ON c.order_item_id=i.id JOIN studio.payment_obligations o ON o.order_id=i.order_id WHERE c.scope_id=$1 AND o.status<>'satisfied'`,
              [scope.id],
            )
          ).rowCount,
          409,
          "CHANGE_NOT_PAID",
          "The change order is not ready",
        );
        const change=(await tx.query(`SELECT c.*,i.scope,i.quantity,o.status AS order_status FROM studio.project_change_orders c JOIN studio.order_items i ON i.id=c.order_item_id JOIN studio.orders o ON o.id=i.order_id WHERE c.scope_id=$1 FOR UPDATE OF c`,[scope.id])).rows[0];
        if(change){
          ensure(change.status==='pending'&&change.order_status==='confirmed',409,'CHANGE_CLOSED','This change order is unavailable');
          const expanded=scopeSchema.parse(change.scope);
          let position=(await tx.query('SELECT coalesce(max(position),-1)+1 AS next FROM studio.deliverables WHERE project_id=$1',[scope.project_id])).rows[0].next;
          ensure(position+expanded.deliverables.length*change.quantity<=100,422,'SCOPE_TOO_LARGE','Project supports up to 100 deliverables');
          for(let count=0;count<change.quantity;count++)for(const item of expanded.deliverables)await tx.query('INSERT INTO studio.deliverables(project_id,title,kind,position) VALUES($1,$2,$3,$4)',[scope.project_id,item.title,item.kind,position++]);
          await tx.query('UPDATE studio.revision_entitlements SET included=included+$2 WHERE project_id=$1',[scope.project_id,change.entitlement_delta]);
          await tx.query("UPDATE studio.project_change_orders SET status='active' WHERE order_item_id=$1",[change.order_item_id]);
          await tx.query("UPDATE studio.projects SET status='in_progress' WHERE id=$1 AND status IN('delivered','completed')",[scope.project_id]);
          await audit(tx,a.id,'change_order.activated',change.order_item_id,{addedRevisions:change.entitlement_delta});
        }
        await tx.query(
          `UPDATE studio.scope_revisions SET status='superseded' WHERE project_id=$1 AND status='active'`,
          [scope.project_id],
        );
        await tx.query(
          `UPDATE studio.scope_revisions SET status='active' WHERE id=$1`,
          [scope.id],
        );
        await tx.query(
          "UPDATE studio.projects SET active_scope_id=$2,revision=revision+1 WHERE id=$1",
          [scope.project_id, scope.id],
        );
        await audit(tx, a.id, "scope.activated", scope.id, {
          reason: scope.reason,
        });
        return { activated: true };
      });
    },
  );
  for (const action of ["complete", "reopen"])
    r.add(
      "POST",
      "/staff/milestones/:id/" + action,
      "staff",
      action === "complete"
        ? z.strictObject({ expectedRevision: z.number().int().positive().optional() })
        : z.strictObject({ expectedRevision: z.number().int().positive().optional(), reason: z.string().trim().min(1).max(1000) }),
      async (c, d) => {
        const a = staff(c.actor, ["owner", "manager"]);
        return c.db.tx(a, async (tx) => {
          const target = (await tx.query("SELECT project_id FROM studio.milestones WHERE id=$1",[c.params.id])).rows[0];
          if (!target) throw missing();
          const p = await project(tx, a, target.project_id, "read", true);
          const m = (await tx.query("SELECT * FROM studio.milestones WHERE id=$1 FOR UPDATE",[c.params.id])).rows[0];
          if (!m) throw missing();
          ensure(d.expectedRevision === undefined || m.revision === d.expectedRevision,409,"STALE_REVISION","Refresh the milestone");
          ensure(
            p.active_scope_id === m.scope_id,
            409,
            "INACTIVE_SCOPE",
            "This milestone belongs to an inactive scope",
          );
          if (action === "complete") {
            const blocked = await tx.query(
              `SELECT 1 FROM studio.milestone_deliverables l JOIN studio.deliverables d ON l.deliverable_id=d.id WHERE l.milestone_id=$1 AND d.work_state<>'completed'`,
              [m.id],
            );
            ensure(
              !blocked.rowCount,
              409,
              "DELIVERABLES_INCOMPLETE",
              "Linked deliverables must be completed",
            );
          }
          if (action === "complete") {
            const openTasks = await tx.query("SELECT 1 FROM studio.project_tasks WHERE milestone_id=$1 AND state<>'completed' LIMIT 1", [m.id]);
            ensure(!openTasks.rowCount,409,"TASKS_INCOMPLETE","Complete the milestone tasks first");
          }
          const state = action === "complete" ? "completed" : "pending";
          if (m.state === state) return { state,revision:m.revision };
          const { rows } = await tx.query("UPDATE studio.milestones SET state=$2,revision=revision+1 WHERE id=$1 RETURNING revision", [m.id,state]);
          await recordProjectActivity(tx,p.id,action === "complete" ? "milestone_completed" : "milestone_reopened",m.title);
          await audit(tx, a.id, "milestone." + action, m.id, d);
          return { state,revision:rows[0].revision };
        });
      },
    );
  r.add(
    "POST",
    "/staff/projects/:id/updates",
    "staff",
    z.strictObject({
      body: z.string().min(1).max(10000),
      visibility: z.enum(["internal", "client"]),
      publish: z.boolean(),
    }),
    async (c, d) => {
      const a = staff(c.actor);
      return c.db.tx(a, async (tx) => {
        await project(tx, a, c.params.id!);
        return (
          await tx.query(
            `INSERT INTO studio.project_updates(project_id,author_id,body,visibility,published_at) VALUES($1,$2,$3,$4,CASE WHEN $5 THEN now() ELSE NULL END) RETURNING id`,
            [c.params.id, a.id, d.body, d.visibility, d.publish],
          )
        ).rows[0];
      });
    },
  );
  r.add("GET", "/projects/:id/updates", "user", empty, async (c) => {
    const a = user(c.actor);
    return c.db.tx(a, async (tx) => {
      await project(tx, a, c.params.id!);
      return (
        await tx.query(
          `SELECT id,body,published_at FROM studio.project_updates WHERE project_id=$1 AND visibility='client' AND published_at IS NOT NULL ORDER BY published_at DESC,id LIMIT 100`,
          [c.params.id],
        )
      ).rows;
    });
  });
  r.add("GET", "/projects/:id/deliverables", "user", empty, async (c) => {
    const a = user(c.actor);
    return c.db.tx(a, async (tx) => {
      await project(tx, a, c.params.id!);
      return (
        await tx.query(
          `SELECT d.id,d.title,d.kind,d.work_state,d.revision,v.id AS version_id,v.number AS version_number,a.decision AS review_state FROM studio.deliverables d LEFT JOIN LATERAL(SELECT id,number FROM studio.versions WHERE deliverable_id=d.id AND published_at IS NOT NULL AND withdrawn_at IS NULL AND number>=d.review_version_number ORDER BY number DESC LIMIT 1)v ON true LEFT JOIN LATERAL(SELECT decision FROM studio.approvals WHERE version_id=v.id ORDER BY created_at DESC,id DESC LIMIT 1)a ON true WHERE d.project_id=$1 ORDER BY d.position,d.id LIMIT 100`,
          [c.params.id],
        )
      ).rows;
    });
  });
}
