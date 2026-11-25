import { z } from "zod";
import type { Registry } from "../platform/http.js";
import { user, project, staff } from "../platform/access.js";
import { ensure } from "../platform/errors.js";
import { audit } from "../platform/outbox.js";
import { empty, uuid } from "./catalog.js";
export function briefRoutes(r: Registry) {
  r.add("GET", "/projects/:id/brief", "user", empty, async (c) => {
    const a = user(c.actor);
    return c.db.tx(a, async (tx) => {
      await project(tx, a, c.params.id!);
      return (
        await tx.query(
          "SELECT b.id,b.answers,b.revision,b.completed_at,t.schema FROM studio.brief_submissions b LEFT JOIN studio.brief_templates t ON b.template_id=t.id WHERE b.project_id=$1",
          [c.params.id],
        )
      ).rows[0];
    });
  });
  r.add(
    "PUT",
    "/projects/:id/brief",
    "user",
    z.strictObject({
      answers: z.record(z.string().max(120), z.unknown()),
      assetIds: z.array(uuid).max(30),
      expectedRevision: z.number().int().positive(),
    }),
    async (c, d) => {
      const a = user(c.actor);
      return c.db.tx(a, async (tx) => {
        await project(tx, a, c.params.id!, "edit");
        const brief = (
          await tx.query(
            "UPDATE studio.brief_submissions SET answers=$2,revision=revision+1,completed_at=NULL,override_reason=NULL WHERE project_id=$1 AND revision=$3 RETURNING id,revision",
            [c.params.id, JSON.stringify(d.answers), d.expectedRevision],
          )
        ).rows[0];
        ensure(brief, 409, "STALE_REVISION", "Refresh the brief before saving");
        await tx.query("DELETE FROM studio.brief_assets WHERE brief_id=$1", [
          brief.id,
        ]);
        for (const id of new Set(d.assetIds))
          await tx.query(
            "INSERT INTO studio.brief_assets(project_id,brief_id,asset_id) VALUES($1,$2,$3)",
            [c.params.id, brief.id, id],
          );
        return { revision: brief.revision };
      });
    },
  );
  r.add(
    "POST",
    "/projects/:id/brief/submit",
    "user",
    z.strictObject({ expectedRevision: z.number().int().positive() }),
    async (c, d) => {
      const a = user(c.actor);
      return c.db.tx(a, async (tx) => {
        await project(tx, a, c.params.id!, "edit");
        const brief = (
          await tx.query(
            "SELECT b.*,t.schema FROM studio.brief_submissions b LEFT JOIN studio.brief_templates t ON b.template_id=t.id WHERE b.project_id=$1 FOR UPDATE OF b",
            [c.params.id],
          )
        ).rows[0];
        ensure(
          brief && brief.revision === d.expectedRevision,
          409,
          "STALE_REVISION",
          "Refresh the brief",
        );
        ensure(!brief.completed_at, 409, "BRIEF_ALREADY_SUBMITTED", "Edit the brief before submitting a new version");
        const missing: string[] = [];
        const fields = brief.schema?.fields ?? [];
        for (const f of fields) {
          const value = brief.answers[f.id];
          if (
            f.required &&
            (value === undefined || value === null || value === "")
          ) {
            missing.push(f.id);
            continue;
          }
          if (value !== undefined && value !== null && value !== "") {
            if (
              f.type === "text" &&
              (typeof value !== "string" || value.length > 10000)
            )
              missing.push(f.id);
            if (
              f.type === "number" &&
              (typeof value !== "number" || !Number.isFinite(value))
            )
              missing.push(f.id);
            if (f.type === "choice" && !f.options?.includes(value))
              missing.push(f.id);
            if (
              f.type === "upload" &&
              !(
                await tx.query(
                  `SELECT 1 FROM studio.brief_assets b JOIN studio.assets a ON b.asset_id=a.id WHERE b.brief_id=$1 AND a.id=$2 AND a.state='clean'`,
                  [
                    brief.id,
                    typeof value === "string" &&
                    z.uuid().safeParse(value).success
                      ? value
                      : null,
                  ],
                )
              ).rowCount
            )
              missing.push(f.id);
          }
        }
        ensure(
          !missing.length,
          422,
          "BRIEF_INCOMPLETE",
          "Missing or invalid fields: " + missing.join(", "),
        );
        ensure(
          !(
            await tx.query(
              `SELECT 1 FROM studio.brief_assets b JOIN studio.assets a ON b.asset_id=a.id WHERE b.brief_id=$1 AND a.state<>'clean'`,
              [brief.id],
            )
          ).rowCount,
          409,
          "FILES_PROCESSING",
          "Wait for uploaded files to finish processing",
        );
        await tx.query(
          "UPDATE studio.brief_submissions SET completed_at=now(),override_reason=NULL,revision=revision+1 WHERE id=$1",
          [brief.id],
        );
        await audit(tx, a.id, "brief.submitted", brief.id);
        return { submitted: true };
      });
    },
  );
  r.add(
    "POST",
    "/staff/projects/:id/brief/override",
    "staff",
    z.strictObject({ reason: z.string().min(10).max(1000) }),
    async (c, d) => {
      const a = staff(c.actor, ["owner", "manager"]);
      return c.db.tx(a, async (tx) => {
        await project(tx, a, c.params.id!);
        await tx.query(
          "UPDATE studio.brief_submissions SET completed_at=now(),override_reason=$2,revision=revision+1 WHERE project_id=$1",
          [c.params.id, d.reason],
        );
        await audit(tx, a.id, "brief.override", c.params.id, {
          reason: d.reason,
        });
        return { submitted: true, override: true };
      });
    },
  );
}
