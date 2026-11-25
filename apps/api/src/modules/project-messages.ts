import { z } from "zod";
import type { Registry } from "../platform/http.js";
import { project, user } from "../platform/access.js";
import { once } from "../platform/idempotency.js";
import { ensure, missing } from "../platform/errors.js";
import { empty } from "./catalog.js";

const sequence = z.string().regex(/^(0|[1-9]\d{0,17})$/);
const messageBody = z.string().trim().min(1).max(5000);
const projection = "sequence,author_id,visibility,body,replaces,created_at";

export function projectMessageRoutes(r: Registry) {
  r.add("GET", "/projects/:id/messages", "user", empty, async c => {
    const actor = user(c.actor);
    const after = sequence.safeParse(c.req.query.after ?? "0");
    ensure(after.success, 400, "INVALID_CURSOR", "Invalid message cursor");
    return c.db.tx(actor, async tx => {
      await project(tx, actor, c.params.id!);
      const { rows } = await tx.query(
        `SELECT ${projection}, ARRAY(
           SELECT l.asset_id FROM studio.project_message_attachments l
           JOIN studio.assets a ON a.id=l.asset_id AND a.state='clean'
           WHERE l.message_sequence=m.sequence ORDER BY l.asset_id
         ) AS attachment_ids
         FROM studio.project_messages m WHERE m.project_id=$1 AND sequence>$2 ORDER BY sequence LIMIT 51`,
        [c.params.id, after.data],
      );
      const { rows: [cursor] } = await tx.query(
        "SELECT sequence FROM studio.project_message_cursors WHERE project_id=$1 AND user_id=$2",
        [c.params.id, actor.id],
      );
      const events = rows.slice(0, 50);
      return { events, nextCursor: events.at(-1)?.sequence ?? after.data, hasMore: rows.length > 50, readThrough: cursor?.sequence ?? "0" };
    });
  });

  r.add("POST", "/projects/:id/messages", "user", z.strictObject({
    body: messageBody, visibility: z.enum(["client", "internal"]).default("client"), replaces: sequence.optional(),
    attachments: z.array(z.uuid()).max(5).default([]),
  }), async (c, input) => {
    const actor = user(c.actor);
    ensure(!actor.projectId, 403, "FORBIDDEN", "Account access is required to send messages");
    ensure(input.visibility !== "internal" || (actor.role !== "customer" && actor.mfa),
      403, "FORBIDDEN", "Internal messaging requires authorized staff");
    const projectId = c.params.id!;
    return c.db.tx(actor, async tx => {
      await project(tx, actor, projectId, "edit", true);
      return once(tx, c.config.secret, actor.id, "project-message:" + projectId, c.key, input, async () => {
        if (input.replaces) {
          const { rows: [previous] } = await tx.query(
            "SELECT author_id, visibility FROM studio.project_messages WHERE project_id=$1 AND sequence=$2",
            [projectId, input.replaces],
          );
          if (!previous) throw missing();
          ensure(previous.author_id === actor.id && previous.visibility === input.visibility,
            403, "FORBIDDEN", "Only the author can revise a message without changing its audience");
          const { rowCount } = await tx.query("SELECT 1 FROM studio.project_messages WHERE replaces=$1", [input.replaces]);
          ensure(!rowCount, 409, "MESSAGE_CHANGED", "Refresh the message before editing");
        }
        const attachments = [...new Set(input.attachments)].sort();
        if (attachments.length) {
          const { rowCount } = await tx.query(
            `SELECT a.id FROM studio.assets a
             WHERE a.id=ANY($1::uuid[]) AND a.project_id=$2 AND a.owner_id=$3 AND a.state='clean'
               AND a.kind IN ('image','video') AND EXISTS (
                 SELECT 1 FROM studio.asset_variants v WHERE v.asset_id=a.id AND v.kind='preview'
               )`,
            [attachments, projectId, actor.id],
          );
          ensure(rowCount === attachments.length, 422, "ATTACHMENT_UNAVAILABLE", "Choose your own scanned project previews");
        }
        const { rows: [event] } = await tx.query(
          `INSERT INTO studio.project_messages(project_id,author_id,visibility,body,replaces)
           VALUES($1,$2,$3,$4,$5) RETURNING ${projection}`,
          [projectId, actor.id, input.visibility, input.body, input.replaces ?? null],
        );
        if (attachments.length) await tx.query(
          "INSERT INTO studio.project_message_attachments(project_id,message_sequence,asset_id) SELECT $1,$2,unnest($3::uuid[])",
          [projectId, event.sequence, attachments],
        );
        return { ...event, attachment_ids: attachments };
      });
    });
  });

  r.add("PUT", "/projects/:id/messages/read", "user", z.strictObject({ sequence }), async (c, input) => {
    const actor = user(c.actor);
    return c.db.tx(actor, async tx => {
      await project(tx, actor, c.params.id!);
      const { rowCount } = await tx.query("SELECT 1 FROM studio.project_messages WHERE project_id=$1 AND sequence=$2",
        [c.params.id, input.sequence]);
      if (!rowCount) throw missing();
      const { rows: [cursor] } = await tx.query(
        `INSERT INTO studio.project_message_cursors(project_id,user_id,sequence) VALUES($1,$2,$3)
         ON CONFLICT(project_id,user_id) DO UPDATE SET sequence=greatest(studio.project_message_cursors.sequence,EXCLUDED.sequence)
         RETURNING sequence`,
        [c.params.id, actor.id, input.sequence],
      );
      return { readThrough: cursor.sequence };
    });
  });
}
