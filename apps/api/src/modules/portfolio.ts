import { z } from "zod";
import { staff, project } from "../platform/access.js";
import type { Tx } from "../platform/database.js";
import { ensure, missing } from "../platform/errors.js";
import type { Registry } from "../platform/http.js";
import { audit, enqueue } from "../platform/outbox.js";
import { empty, uuid } from "./catalog.js";

const editorRoles = ["owner", "manager"];
const conceptSlugs = new Set(["soft-form", "a-clearer-story", "kinetic-form"]);
const slug = z.string().max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const mediaItem = z.strictObject({ publicMediaId: uuid, alt: z.string().trim().min(1).max(300) });
const editorial = z.strictObject({
  slug,
  kind: z.enum(["case-study", "insight"]).default("case-study"),
  title: z.string().trim().min(1).max(160),
  body: z.string().trim().min(1).max(16000),
  metadata: z.strictObject({
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().min(1).max(300),
  }),
  provenance: z.string().trim().min(5).max(1000),
  service: slug.optional(),
  industry: slug.optional(),
  media: z.array(mediaItem).max(12),
  comparisons: z.array(z.strictObject({ beforeId: uuid, afterId: uuid })).max(6),
});
const publication = editorial.extend({
  expectedRevision: z.number().int().positive(),
  status: z.enum(["draft", "review", "published"]),
});
type Editorial = z.infer<typeof editorial>;

async function recordRevision(tx: Tx, id: string, revision: number, status: string, input: Editorial, actorId: string) {
  const ids = input.media.map(item => item.publicMediaId);
  ensure(new Set(ids).size === ids.length, 422, "DUPLICATE_MEDIA", "Each public image may appear once");
  const rows = ids.length ? (await tx.query(
    `SELECT id,project_id,asset_id,alt,width,revoked_at,comparison_ref,comparison_side
       FROM studio.public_media WHERE id=ANY($1::uuid[]) ORDER BY id FOR SHARE`, [ids],
  )).rows : [];
  const media = new Map(rows.map(row => [row.id, row]));
  for (const item of input.media) {
    const row = media.get(item.publicMediaId);
    ensure(row && !row.revoked_at && row.alt === item.alt, 409, "MEDIA_UNAVAILABLE", "Use the current permission and alt text for each public image");
    if (status === "published") {
      ensure(row.width, 409, "MEDIA_NOT_READY", "All public derivatives must be ready");
    }
  }
  const used = new Set<string>();
  for (const pair of input.comparisons) {
    const before = media.get(pair.beforeId), after = media.get(pair.afterId);
    ensure(before && after && before.asset_id !== after.asset_id && before.project_id === after.project_id &&
      before.comparison_ref && before.comparison_ref === after.comparison_ref &&
      before.comparison_side === "before" && after.comparison_side === "after" &&
      !used.has(pair.beforeId) && !used.has(pair.afterId),
    422, "INVALID_COMPARISON", "Use distinct permitted before and after images from one recorded comparison");
    used.add(pair.beforeId);
    used.add(pair.afterId);
  }
  await tx.query(
    `INSERT INTO studio.case_study_revisions(case_id,revision,status,title,body,metadata,provenance,service,industry,comparisons,changed_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [id, revision, status, input.title, input.body, JSON.stringify(input.metadata), input.provenance,
      input.service ?? null, input.industry ?? null, JSON.stringify(input.comparisons), actorId],
  );
  if (ids.length) {
    await tx.query(
      `INSERT INTO studio.case_study_media(case_id,revision,media_id,position)
       SELECT $1,$2,media_id,position FROM unnest($3::uuid[]) WITH ORDINALITY AS items(media_id,position)`,
      [id, revision, ids],
    );
  }
}

const mediaProjection = `jsonb_build_object('id',m.id,'alt',m.alt,'width',m.width,'height',m.height,
  'path','/api/v1/public-media/'||m.id||'/image')`;
const publicProjection = `c.slug,c.title,c.body,c.metadata,c.service,c.industry,c.comparisons,
  COALESCE((SELECT jsonb_agg(${mediaProjection} ORDER BY a.position)
    FROM studio.case_study_media a JOIN studio.public_media m ON m.id=a.media_id
    WHERE a.case_id=c.id AND a.revision=c.revision),'[]'::jsonb) AS media`;
const visibleMedia = `m.revoked_at IS NULL AND m.width IS NOT NULL AND EXISTS (
  SELECT 1 FROM studio.case_study_media a JOIN studio.published_editorial c
    ON c.id=a.case_id AND c.revision=a.revision WHERE a.media_id=m.id
)`;

export function portfolioRoutes(r: Registry) {
  for (const [path, kind] of [["/portfolio", "case-study"], ["/insights", "insight"]] as const) {
    r.add("GET", path, "public", empty, async c => (
      await c.db.pool.query(
        `SELECT ${publicProjection} FROM studio.published_editorial c WHERE c.kind=$1 ORDER BY c.changed_at DESC,c.slug LIMIT 100`, [kind],
      )
    ).rows);
    r.add("GET", path + "/:slug", "public", empty, async c => {
      const row = (await c.db.pool.query(
        `SELECT ${publicProjection} FROM studio.published_editorial c WHERE c.kind=$1 AND c.slug=$2`, [kind, c.params.slug],
      )).rows[0];
      if (!row) throw missing();
      return row;
    });
  }

  r.add("GET", "/sitemap.xml", "public", empty, async c => {
    const { rows } = await c.db.pool.query("SELECT slug,kind FROM studio.published_editorial ORDER BY kind,slug");
    const locations = rows.map(row => c.config.origin + (row.kind === "insight" ? "/insights/" : "/work/") + encodeURIComponent(row.slug));
    c.res.type("application/xml").send('<?xml version="1.0" encoding="UTF-8"?>' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      locations.map(location => `<url><loc>${location}</loc></url>`).join("") + "</urlset>");
  });

  r.add("GET", "/public-media/:id", "public", empty, async c => {
    const row = (await c.db.pool.query(
      `SELECT ${mediaProjection} AS media FROM studio.public_media m WHERE m.id=$1 AND ${visibleMedia}`, [c.params.id],
    )).rows[0];
    if (!row) throw missing();
    return row.media;
  });
  r.add("GET", "/public-media/:id/image", "public", empty, async c => {
    const row = (await c.db.pool.query(
      `SELECT m.jpeg FROM studio.public_media m WHERE m.id=$1 AND ${visibleMedia}`, [c.params.id],
    )).rows[0];
    if (!row) throw missing();
    c.res.type("image/jpeg").send(row.jpeg);
  });

  r.add("POST", "/staff/public-media", "staff", z.strictObject({
    assetId: uuid,
    provenance: z.string().trim().min(5).max(1000),
    permissionNote: z.string().trim().min(5).max(2000),
    alt: z.string().trim().min(1).max(300),
    comparison: z.strictObject({ ref: slug, side: z.enum(["before", "after"]) }).optional(),
  }), async (c, input) => {
    const actor = staff(c.actor, editorRoles);
    return c.db.tx(actor, async tx => {
      const source = (await tx.query(
        `SELECT a.project_id,v.checksum FROM studio.assets a JOIN studio.asset_variants v
         ON v.asset_id=a.id AND v.project_id=a.project_id
         WHERE a.id=$1 AND a.kind='image' AND a.state='clean' AND v.kind='preview' AND v.metadata->>'mime'='image/jpeg'`,
        [input.assetId],
      )).rows[0];
      if (!source) throw missing();
      await project(tx, actor, source.project_id);
      const result = (await tx.query(
        `INSERT INTO studio.public_media(project_id,asset_id,preview_checksum,provenance,permission_note,authorized_by,alt,comparison_ref,comparison_side)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
        [source.project_id, input.assetId, source.checksum, input.provenance, input.permissionNote, actor.id,
          input.alt, input.comparison?.ref ?? null, input.comparison?.side ?? null],
      )).rows[0];
      await enqueue(tx, "content.publish-media", "public-media:" + result.id, { publicMediaId: result.id, projectId: source.project_id });
      await audit(tx, actor.id, "portfolio.media-authorized", result.id);
      return { id: result.id, status: "preparing" };
    });
  });
  r.add("POST", "/staff/public-media/:id/revoke", "staff", empty, async c => {
    const actor = staff(c.actor, editorRoles);
    return c.db.tx(actor, async tx => {
      const result = await tx.query(
        "UPDATE studio.public_media SET revoked_at=COALESCE(revoked_at,now()) WHERE id=$1 RETURNING id", [c.params.id],
      );
      if (!result.rowCount) throw missing();
      await audit(tx, actor.id, "portfolio.media-revoked", c.params.id);
      return { id: c.params.id, revoked: true };
    });
  });

  r.add("POST", "/staff/case-studies", "staff", editorial, async (c, input) => {
    const actor = staff(c.actor, editorRoles);
    ensure(input.kind !== "case-study" || !conceptSlugs.has(input.slug), 409, "CONCEPT_SLUG", "Choose a slug distinct from the labeled concept studies");
    return c.db.tx(actor, async tx => {
      const row = (await tx.query(
        "INSERT INTO studio.editorial_entries(slug,kind,status,revision) VALUES ($1,$2,'draft',1) RETURNING id,status,revision",
        [input.slug, input.kind],
      )).rows[0];
      await recordRevision(tx, row.id, 1, "draft", input, actor.id);
      await audit(tx, actor.id, "portfolio.draft-created", row.id);
      return row;
    });
  });
  r.add("GET", "/staff/case-studies/:id", "staff", empty, async c => {
    const actor = staff(c.actor, editorRoles);
    return c.db.tx(actor, async tx => {
      const row = (await tx.query(
        `SELECT c.id,c.slug,c.kind,c.status,c.revision,r.title,r.body,r.metadata,r.provenance,
           r.service,r.industry,r.comparisons,COALESCE((
             SELECT jsonb_agg(jsonb_build_object('publicMediaId',m.id,'alt',m.alt,'ready',m.width IS NOT NULL AND m.revoked_at IS NULL) ORDER BY a.position)
             FROM studio.case_study_media a JOIN studio.public_media m ON m.id=a.media_id
             WHERE a.case_id=c.id AND a.revision=c.revision
           ),'[]'::jsonb) AS media
         FROM studio.editorial_entries c JOIN studio.case_study_revisions r ON r.case_id=c.id AND r.revision=c.revision WHERE c.id=$1`,
        [c.params.id],
      )).rows[0];
      if (!row) throw missing();
      return row;
    });
  });
  r.add("PUT", "/staff/case-studies/:id", "staff", publication, async (c, input) => {
    const actor = staff(c.actor, editorRoles);
    return c.db.tx(actor, async tx => {
      const row = (await tx.query("SELECT * FROM studio.editorial_entries WHERE id=$1 FOR UPDATE", [c.params.id])).rows[0];
      if (!row) throw missing();
      ensure(row.revision === input.expectedRevision, 409, "REVISION_CONFLICT", "Reload this draft before changing it");
      ensure(row.kind === input.kind && row.slug === input.slug, 409, "EDITORIAL_IDENTITY", "The editorial type and slug cannot change");
      if (input.status === "published") {
        ensure(row.status === "review", 409, "REVIEW_REQUIRED", "Review this revision before publishing it");
        ensure(input.kind === "insight" || input.media.length, 409, "MEDIA_REQUIRED", "Add permitted public media before publishing");
        const reviewed = (await tx.query(
          `SELECT title,body,metadata,provenance,service,industry,comparisons,
           COALESCE((SELECT jsonb_agg(a.media_id ORDER BY a.position) FROM studio.case_study_media a
             WHERE a.case_id=r.case_id AND a.revision=r.revision),'[]'::jsonb) AS media
           FROM studio.case_study_revisions r WHERE case_id=$1 AND revision=$2`, [row.id, row.revision],
        )).rows[0];
        ensure(reviewed && reviewed.title === input.title && reviewed.body === input.body &&
          reviewed.metadata.title === input.metadata.title && reviewed.metadata.description === input.metadata.description &&
          reviewed.provenance === input.provenance && reviewed.service === (input.service ?? null) &&
          reviewed.industry === (input.industry ?? null) &&
          reviewed.media.length === input.media.length && input.media.every((item: Editorial["media"][number], i: number) => item.publicMediaId === reviewed.media[i]) &&
          reviewed.comparisons.length === input.comparisons.length && input.comparisons.every((pair: Editorial["comparisons"][number], i: number) =>
            pair.beforeId === reviewed.comparisons[i].beforeId && pair.afterId === reviewed.comparisons[i].afterId),
        409, "REVIEW_CHANGED", "Review the changed content before publishing it");
      }
      const revision = row.revision + 1;
      await recordRevision(tx, row.id, revision, input.status, input, actor.id);
      await tx.query("UPDATE studio.editorial_entries SET status=$2,revision=$3,changed_at=now() WHERE id=$1", [row.id, input.status, revision]);
      await audit(tx, actor.id, "portfolio." + input.status, row.id, { revision });
      return { id: row.id, status: input.status, revision };
    });
  });
}
