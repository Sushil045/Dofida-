import { z } from "zod";
import type { Registry } from "../platform/http.js";
import type { Tx, Actor } from "../platform/database.js";
import { user, staff, project } from "../platform/access.js";
import { empty, uuid } from "./catalog.js";
import { ensure, missing } from "../platform/errors.js";
import { audit } from "../platform/outbox.js";
import { once } from "../platform/idempotency.js";
import { digest, sha256 } from "../platform/crypto.js";

const approvalTerms = "Creative approval applies only to this published version. It does not authorize payment or release files.";
const approvalTermsHash = sha256(approvalTerms);

export async function version(
  tx: Tx,
  a: Actor,
  id: string,
  action: "read" | "edit" | "approve" = "read",
) {
  const v = (await tx.query("SELECT * FROM studio.versions WHERE id=$1", [id]))
    .rows[0];
  if (!v) throw missing();
  await project(tx, a, v.project_id, action);
  return v;
}
async function currentVersion(tx: Tx, v: any) {
  const latest = (
    await tx.query(
      "SELECT id FROM studio.versions WHERE deliverable_id=$1 AND published_at IS NOT NULL AND withdrawn_at IS NULL ORDER BY number DESC LIMIT 1",
      [v.deliverable_id],
    )
  ).rows[0];
  ensure(
    latest?.id === v.id,
    409,
    "LATEST_VERSION_REQUIRED",
    "Review the latest published version",
  );
}

export function reviewRoutes(r: Registry) {
  r.add("GET", "/deliverables/:id/versions", "user", empty, async (c) => {
    const a = user(c.actor);
    return c.db.tx(a, async (tx) => {
      const d = (
        await tx.query(
          "SELECT project_id FROM studio.deliverables WHERE id=$1",
          [c.params.id],
        )
      ).rows[0];
      if (!d) throw missing();
      await project(tx, a, d.project_id);
      return (
        await tx.query(
          `SELECT v.id,v.number,v.revision,v.published_at,v.withdrawn_at,$2::text AS approval_terms,$3::text AS approval_terms_hash,
 CASE WHEN v.number >= (SELECT review_version_number FROM studio.deliverables WHERE id=v.deliverable_id)
 THEN (SELECT decision FROM studio.approvals WHERE version_id=v.id ORDER BY created_at DESC,id DESC LIMIT 1) END AS review_state,
 (SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.id,'kind',a.kind,'mime',a.mime)), '[]'::jsonb) FROM studio.version_assets va JOIN studio.assets a ON a.id=va.asset_id WHERE va.version_id=v.id AND a.state='clean' AND (va.role='preview' OR (a.kind='document' AND a.mime='application/pdf'))) AS review_assets FROM studio.versions v WHERE v.deliverable_id=$1 ORDER BY number DESC LIMIT 100`,
          [c.params.id, approvalTerms, approvalTermsHash],
        )
      ).rows;
    });
  });
  r.add(
    "POST",
    "/staff/deliverables/:id/versions",
    "staff",
    z.strictObject({
      expectedRevision: z.number().int().positive(),
      assets: z
        .array(
          z.strictObject({
            assetId: uuid,
            role: z.enum(["preview", "source", "final"]),
          }),
        )
        .min(1)
        .max(30),
    }),
    async (c, d) => {
      const a = staff(c.actor);
      return c.db.tx(a, async (tx) => {
        const deliverable = (
          await tx.query(
            "SELECT * FROM studio.deliverables WHERE id=$1 FOR UPDATE",
            [c.params.id],
          )
        ).rows[0];
        if (!deliverable) throw missing();
        await project(tx, a, deliverable.project_id);
        ensure(
          deliverable.revision === d.expectedRevision,
          409,
          "STALE_REVISION",
          "Refresh the deliverable",
        );
        ensure(
          new Set(d.assets.map((v: any) => v.assetId + v.role)).size ===
            d.assets.length,
          422,
          "DUPLICATE_ASSET",
          "Asset/role combinations must be unique",
        );
        for (const entry of d.assets) {
          const asset = (
            await tx.query(
              "SELECT state,project_id,kind FROM studio.assets WHERE id=$1",
              [entry.assetId],
            )
          ).rows[0];
          ensure(
            asset && asset.project_id === deliverable.project_id,
            422,
            "ASSET_SCOPE",
            "Choose an asset from this project",
          );
          ensure(
            asset.state === "clean",
            409,
            "ASSET_NOT_READY",
            "Assets must finish safe processing",
          );
          if (entry.role === "preview")
            ensure(
                ["image", "video", "model"].includes(asset.kind),
              422,
              "UNSAFE_PREVIEW",
              "Use a safe image, video, or model preview",
            );
        }
        const v = (
          await tx.query(
            `INSERT INTO studio.versions(project_id,deliverable_id,number) SELECT $1,$2,coalesce(max(number),0)+1 FROM studio.versions WHERE deliverable_id=$2 RETURNING id,number,revision`,
            [deliverable.project_id, deliverable.id],
          )
        ).rows[0];
        for (const entry of d.assets)
          await tx.query(
            "INSERT INTO studio.version_assets(project_id,version_id,asset_id,role) VALUES($1,$2,$3,$4)",
            [deliverable.project_id, v.id, entry.assetId, entry.role],
          );
        await tx.query(
          `UPDATE studio.deliverables SET revision=revision+1,work_state='in_progress' WHERE id=$1`,
          [deliverable.id],
        );
        await audit(tx, a.id, "version.created", v.id);
        return v;
      });
    },
  );
  r.add(
    "POST",
    "/staff/deliverable-versions/:id/publish",
    "staff",
    z.strictObject({ expectedRevision: z.number().int().positive() }),
    async (c, d) => {
      const a = staff(c.actor);
      return c.db.tx(a, async (tx) => {
        const v = await version(tx, a, c.params.id!);
        await tx.query(
          "SELECT id FROM studio.deliverables WHERE id=$1 FOR UPDATE",
          [v.deliverable_id],
        );
        ensure(
          !v.published_at && !v.withdrawn_at && v.revision === d.expectedRevision,
          409,
          "STALE_REVISION",
          "Version is already published or changed",
        );
        const { rows: [deliverable] } = await tx.query(
          "SELECT review_version_number FROM studio.deliverables WHERE id=$1", [v.deliverable_id],
        );
        ensure(v.number > deliverable.review_version_number, 409, "LATEST_VERSION_REQUIRED", "Publish a newer version");
        await tx.query("SELECT id FROM studio.versions WHERE id=$1 FOR UPDATE", [v.id]);
        const assets = (
          await tx.query(
            "SELECT va.role,a.state,a.kind FROM studio.version_assets va JOIN studio.assets a ON va.asset_id=a.id WHERE va.version_id=$1",
            [v.id],
          )
        ).rows;
        ensure(
          assets.length &&
            assets.every((x) => x.state === "clean") &&
            assets.some(
              (x) =>
                x.role === "preview" && ["image", "video", "model"].includes(x.kind),
            ),
          409,
          "PREVIEW_REQUIRED",
          "A clean, safe preview is required",
        );
        const row = (
          await tx.query(
            "UPDATE studio.versions SET published_at=now(),revision=revision+1 WHERE id=$1 AND revision=$2 RETURNING id,revision",
            [v.id, d.expectedRevision],
          )
        ).rows[0];
        ensure(row, 409, "STALE_REVISION", "Version changed");
        await tx.query(
          `UPDATE studio.deliverables SET work_state='ready_for_review',review_version_number=$2,revision=revision+1 WHERE id=$1`,
          [v.deliverable_id, v.number],
        );
        await audit(tx, a.id, "version.published", v.id);
        return row;
      });
    },
  );
  r.add(
    "POST",
    "/staff/deliverable-versions/:id/withdraw",
    "staff",
    z.strictObject({
      expectedRevision: z.number().int().positive(),
      reason: z.string().min(1).max(1000),
    }),
    async (c, d) => {
      const a = staff(c.actor);
      return c.db.tx(a, async (tx) => {
        const v = await version(tx, a, c.params.id!);
        await tx.query("SELECT id FROM studio.deliverables WHERE id=$1 FOR UPDATE", [v.deliverable_id]);
        const row = (
          await tx.query(
            "UPDATE studio.versions SET withdrawn_at=now(),revision=revision+1 WHERE id=$1 AND revision=$2 AND withdrawn_at IS NULL RETURNING id",
            [v.id, d.expectedRevision],
          )
        ).rows[0];
        ensure(row, 409, "STALE_REVISION", "Version changed");
        await tx.query(
          `UPDATE studio.deliverables SET work_state='in_progress',revision=revision+1 WHERE id=$1 AND review_version_number <= $2`,
          [v.deliverable_id, v.number],
        );
        await audit(tx, a.id, "version.withdrawn", v.id, { reason: d.reason });
        return { withdrawn: true };
      });
    },
  );
  r.add(
    "GET",
    "/deliverable-versions/:id/comparison",
    "user",
    empty,
    async (c) => {
      const a = user(c.actor),
        other = uuid.parse(c.req.query.withVersionId);
      return c.db.tx(a, async (tx) => {
        const first = await version(tx, a, c.params.id!),
          second = await version(tx, a, other);
        ensure(
          first.deliverable_id === second.deliverable_id,
          422,
          "COMPARISON_SCOPE",
          "Compare versions of the same deliverable",
        );
        const previews = (
          await tx.query(
            `SELECT version_id,asset_id FROM studio.version_assets WHERE version_id=ANY($1::uuid[]) AND role='preview'`,
            [[first.id, second.id]],
          )
        ).rows;
        return {
          versions: [first, second].map((v) => ({
            id: v.id,
            number: v.number,
            previewAssetIds: previews
              .filter((p) => p.version_id === v.id)
              .map((p) => p.asset_id),
          })),
        };
      });
    },
  );
  const anchor = z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("general") }),
    z.strictObject({
      kind: z.literal("pdf"),
      page: z.number().int().min(1).max(10000),
      assetId: uuid.optional(),
    }),
    z.strictObject({
      kind: z.literal("image"),
      assetId: uuid.optional(),
      x: z.number().min(0).max(1),
      y: z.number().min(0).max(1),
    }),
    z.strictObject({
      kind: z.literal("video"),
      assetId: uuid.optional(),
      timeMs: z.number().int().min(0),
    }),
  ]);
  r.add(
    "POST",
    "/deliverable-versions/:id/threads",
    "user",
    z.strictObject({
      body: z.string().trim().min(1).max(10000),
      anchor,
      visibility: z.enum(["client", "internal"]).default("client"),
      mentions: z.array(uuid).max(20).default([]),
    }),
    async (c, d) => {
      const a = user(c.actor);
      return c.db.tx(a, async (tx) => {
        const v = await version(tx, a, c.params.id!, "edit");
        if (d.visibility === "internal") staff(a);
        for (const mention of new Set(d.mentions)) {
          const found =
            mention === a.id ||
            (
              await tx.query(
                "SELECT 1 FROM studio.project_members WHERE project_id=$1 AND user_id=$2",
                [v.project_id, mention],
              )
            ).rowCount;
          ensure(
            found,
            422,
            "INVALID_MENTION",
            "Mention an explicitly assigned project member",
          );
        }
        await tx.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
          "review:" + v.id,
        ]);
        const count = (
          await tx.query(
            "SELECT count(*)::int AS n FROM studio.review_threads WHERE version_id=$1 AND visibility=$2",
            [v.id, d.visibility],
          )
        ).rows[0].n;
        ensure(
          count < 100,
          409,
          "FEEDBACK_LIMIT",
          "This discussion has reached its thread limit; contact the studio",
        );
        let anchoredAsset: string | null = null;
        if (d.anchor.kind !== "general") {
          const media = (
            await tx.query(
              "SELECT a.id,a.kind,a.mime,a.metadata FROM studio.assets a JOIN studio.version_assets va ON va.asset_id=a.id WHERE va.version_id=$1 AND a.state='clean' AND (va.role='preview' OR (a.kind='document' AND a.mime='application/pdf'))",
              [v.id],
            )
          ).rows.filter((x: any) =>
            d.anchor.kind === "pdf"
              ? x.kind === "document" && x.mime === "application/pdf"
              : x.kind === d.anchor.kind,
          );
          const chosen = d.anchor.assetId
            ? media.find((x: any) => x.id === d.anchor.assetId)
            : media.length === 1
              ? media[0]
              : undefined;
          ensure(
            chosen,
            422,
            "ANCHOR_ASSET_REQUIRED",
            "Select a matching file in this version; multiple files require an explicit choice",
          );
          anchoredAsset = chosen.id;
          if (d.anchor.kind === "pdf")
            ensure(
              Number.isInteger(chosen.metadata.pageCount) &&
                d.anchor.page <= chosen.metadata.pageCount,
              422,
              "INVALID_PAGE",
              "Choose a verified page of the selected PDF",
            );
          if (d.anchor.kind === "video")
            ensure(
              typeof chosen.metadata.durationMs === "number" &&
                d.anchor.timeMs <= chosen.metadata.durationMs,
              422,
              "INVALID_TIMESTAMP",
              "Comment time exceeds the selected video duration",
            );
        }
        return (
          await tx.query(
            "INSERT INTO studio.review_threads(project_id,version_id,author_id,kind,x,y,time_ms,body,visibility,page,mentions,asset_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id",
            [
              v.project_id,
              v.id,
              a.id,
              d.anchor.kind,
              d.anchor.x ?? null,
              d.anchor.y ?? null,
              d.anchor.timeMs ?? null,
              d.body,
              d.visibility,
              d.anchor.page ?? null,
              [...new Set(d.mentions)],
              anchoredAsset,
            ],
          )
        ).rows[0];
      });
    },
  );
  r.add(
    "GET",
    "/deliverable-versions/:id/threads",
    "user",
    empty,
    async (c) => {
      const a = user(c.actor);
      return c.db.tx(a, async (tx) => {
        const v = await version(tx, a, c.params.id!);
        return (
          await tx.query(
            "SELECT id,kind,x,y,time_ms,page,asset_id,body,visibility,mentions,resolved_at,created_at FROM studio.review_threads WHERE version_id=$1 ORDER BY created_at,id LIMIT 200",
            [v.id],
          )
        ).rows;
      });
    },
  );
  r.add("GET", "/review-threads/:id/comments", "user", empty, async (c) => {
    const a = user(c.actor);
    return c.db.tx(a, async (tx) => {
      const thread = (
        await tx.query(
          "SELECT project_id,version_id FROM studio.review_threads WHERE id=$1",
          [c.params.id],
        )
      ).rows[0];
      if (!thread) throw missing();
      await version(tx, a, thread.version_id);
      return (
        await tx.query(
          "SELECT id,author_id,body,created_at FROM studio.review_comments WHERE thread_id=$1 ORDER BY created_at,id LIMIT 100",
          [c.params.id],
        )
      ).rows;
    });
  });
  r.add(
    "POST",
    "/review-threads/:id/comments",
    "user",
    z.strictObject({ body: z.string().min(1).max(10000) }),
    async (c, d) => {
      const a = user(c.actor);
      return c.db.tx(a, async (tx) => {
        const thread = (
          await tx.query(
            "SELECT project_id FROM studio.review_threads WHERE id=$1",
            [c.params.id],
          )
        ).rows[0];
        if (!thread) throw missing();
        await project(tx, a, thread.project_id, "edit");
        await tx.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
          "reply:" + c.params.id,
        ]);
        const count = (
          await tx.query(
            "SELECT count(*)::int AS n FROM studio.review_comments WHERE thread_id=$1",
            [c.params.id],
          )
        ).rows[0].n;
        ensure(
          count < 100,
          409,
          "FEEDBACK_LIMIT",
          "This thread has reached its reply limit; contact the studio",
        );
        return (
          await tx.query(
            "INSERT INTO studio.review_comments(project_id,thread_id,author_id,body) VALUES($1,$2,$3,$4) RETURNING id",
            [thread.project_id, c.params.id, a.id, d.body],
          )
        ).rows[0];
      });
    },
  );
  r.add("POST", "/review-threads/:id/resolve", "user", empty, async (c) => {
    const a = user(c.actor);
    return c.db.tx(a, async (tx) => {
      const thread = (
        await tx.query(
          "SELECT project_id FROM studio.review_threads WHERE id=$1",
          [c.params.id],
        )
      ).rows[0];
      if (!thread) throw missing();
      await project(tx, a, thread.project_id, "edit");
      await tx.query(
        "UPDATE studio.review_threads SET resolved_at=now() WHERE id=$1",
        [c.params.id],
      );
      return { resolved: true };
    });
  });
  r.add(
    "POST",
    "/deliverable-versions/:id/approvals",
    "user",
    z.strictObject({
      decision: z.enum(["approved", "changes_requested", "revoked"]),
      expectedRevision: z.number().int().positive(),
      termsHash: z.string().regex(/^[a-f0-9]{64}$/).optional(),
      note: z.string().max(10000).default(""),
    }),
    async (c, d) => {
      const a = user(c.actor);
      ensure(
        a.role === "customer" && !a.projectId,
        403,
        "CLIENT_APPROVAL_REQUIRED",
        "Client approval cannot be impersonated by staff",
      );
      return c.db.tx(a, async (tx) => {
        await version(tx, a, c.params.id!, "approve");
        return once(
          tx,
          c.config.secret,
          a.id,
          "approval:" + c.params.id,
          c.key,
          d,
          async () => {
            const v = await version(tx, a, c.params.id!, "approve");
            const { rows: [deliverable] } = await tx.query(
              "SELECT review_version_number FROM studio.deliverables WHERE id=$1 FOR UPDATE",
              [v.deliverable_id],
            );
            await project(tx, a, v.project_id, "approve");
            await currentVersion(tx, v);
            ensure(v.number >= deliverable.review_version_number, 409, "LATEST_VERSION_REQUIRED", "Review the latest published version");
            ensure(!d.termsHash || d.termsHash === approvalTermsHash, 409, "APPROVAL_TERMS_CHANGED", "Refresh the approval terms");
            if (d.decision === "revoked") {
              const { rows: [prior] } = await tx.query(
                "SELECT decision FROM studio.approvals WHERE version_id=$1 ORDER BY created_at DESC,id DESC LIMIT 1", [v.id],
              );
              ensure(prior?.decision === "approved", 409, "APPROVAL_REQUIRED", "Only a current approval can be revoked");
            }
            const updated = (
              await tx.query(
                "UPDATE studio.versions SET revision=revision+1 WHERE id=$1 AND revision=$2 RETURNING revision",
                [v.id, d.expectedRevision],
              )
            ).rows[0];
            ensure(
              updated,
              409,
              "STALE_REVISION",
              "This version changed; refresh before approval",
            );
            await tx.query(
              `INSERT INTO studio.approvals(project_id,version_id,actor_id,decision,note,created_at,version_revision,terms_hash,idempotency_key_digest)
               VALUES($1,$2,$3,$4,$5,clock_timestamp(),$6,$7,$8)`,
              [v.project_id, v.id, a.id, d.decision, d.note, d.expectedRevision,
                d.decision === "approved" ? approvalTermsHash : null, digest(c.config.secret, c.key!)],
            );
            await tx.query(
              "UPDATE studio.deliverables SET work_state=$2,revision=revision+1 WHERE id=$1",
              [
                v.deliverable_id,
                d.decision === "approved" ? "completed" : "in_progress",
              ],
            );
            await audit(tx, a.id, "version." + d.decision, v.id);
            return { decision: d.decision, revision: updated.revision };
          },
        );
      });
    },
  );
  r.add(
    "POST",
    "/projects/:id/revision-requests",
    "user",
    z.strictObject({
      versionId: uuid,
      body: z.string().trim().min(1).max(10000),
      classification: z
        .enum(["included", "defect", "paid"])
        .default("included"),
    }),
    async (c, d) => {
      const a = user(c.actor);
      return c.db.tx(a, async (tx) => {
        await project(tx, a, c.params.id!, "edit", true);
        if (d.classification === "defect") staff(a);
        ensure(
          d.classification !== "paid",
          409,
          "CHANGE_QUOTE_REQUIRED",
          "Accept and pay a change quote before requesting its included revisions",
        );
        await version(tx, a, d.versionId);
        return once(
          tx,
          c.config.secret,
          a.id,
          "revision:" + c.params.id,
          c.key,
          d,
          async () => {
            await project(tx, a, c.params.id!, "edit");
            const v = await version(tx, a, d.versionId);
            ensure(
              v.project_id === c.params.id,
              422,
              "VERSION_SCOPE",
              "Version does not belong to this project",
            );
            await currentVersion(tx, v);
            const entitlement = (
              await tx.query(
                "SELECT * FROM studio.revision_entitlements WHERE project_id=$1 FOR UPDATE",
                [c.params.id],
              )
            ).rows[0];
            const existing = (
              await tx.query(
                `SELECT id,version_id,body,classification FROM studio.revision_requests WHERE project_id=$1 AND state IN('open','acknowledged')`,
                [c.params.id],
              )
            ).rows[0];
            if (existing) {
              ensure(
                existing.version_id === v.id &&
                  existing.body === d.body &&
                  existing.classification === d.classification,
                409,
                "ROUND_ACTIVE",
                "A revision round is already in progress",
              );
              return { id: existing.id };
            }
            ensure(
              d.classification === "defect" ||
                (entitlement && entitlement.consumed < entitlement.included),
              409,
              "REVISION_LIMIT_REACHED",
              "Request a change quote for additional work",
            );
            const row = (
              await tx.query(
                `INSERT INTO studio.revision_requests(project_id,version_id,actor_id,number,body,classification) SELECT $1,$2,$3,coalesce(max(number),0)+1,$4,$5 FROM studio.revision_requests WHERE project_id=$1 RETURNING id`,
                [c.params.id, v.id, a.id, d.body, d.classification],
              )
            ).rows[0];
            if (d.classification === "included")
              await tx.query(
                "UPDATE studio.revision_entitlements SET consumed=consumed+1 WHERE project_id=$1",
                [c.params.id],
              );
            await audit(tx, a.id, "revision.requested", row.id);
            return row;
          },
        );
      });
    },
  );
  r.add("GET", "/projects/:id/revision-requests", "user", empty, async (c) => {
    const a = user(c.actor);
    return c.db.tx(a, async (tx) => {
      await project(tx, a, c.params.id!);
      return (
        await tx.query(
          "SELECT id,version_id,number,state,body,classification,created_at FROM studio.revision_requests WHERE project_id=$1 ORDER BY number DESC LIMIT 100",
          [c.params.id],
        )
      ).rows;
    });
  });
  r.add(
    "POST",
    "/staff/revision-requests/:id/transitions",
    "staff",
    z.strictObject({ state: z.enum(["acknowledged", "closed"]) }),
    async (c, d) => {
      const a = staff(c.actor);
      return c.db.tx(a, async (tx) => {
        const row = (
          await tx.query(
            "UPDATE studio.revision_requests SET state=$2 WHERE id=$1 RETURNING id",
            [c.params.id, d.state],
          )
        ).rows[0];
        if (!row) throw missing();
        await audit(tx, a.id, "revision." + d.state, row.id);
        return row;
      });
    },
  );
}

