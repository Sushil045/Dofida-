CREATE TABLE studio.public_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  asset_id uuid NOT NULL,
  preview_checksum text NOT NULL CHECK (preview_checksum ~ '^[0-9a-f]{64}$'),
  provenance text NOT NULL CHECK (length(btrim(provenance)) BETWEEN 5 AND 1000),
  permission_note text NOT NULL CHECK (length(btrim(permission_note)) BETWEEN 5 AND 2000),
  authorized_by uuid NOT NULL REFERENCES studio.users(id),
  authorized_at timestamptz NOT NULL DEFAULT now(),
  alt text NOT NULL CHECK (length(btrim(alt)) BETWEEN 1 AND 300),
  comparison_ref text,
  comparison_side text CHECK (comparison_side IN ('before','after')),
  jpeg bytea,
  width integer CHECK (width BETWEEN 1 AND 1600),
  height integer CHECK (height BETWEEN 1 AND 1600),
  revoked_at timestamptz,
  FOREIGN KEY (project_id,asset_id) REFERENCES studio.assets(project_id,id),
  CHECK ((comparison_ref IS NULL) = (comparison_side IS NULL)),
  CHECK (num_nonnulls(jpeg,width,height) IN (0,3)),
  CHECK (jpeg IS NULL OR octet_length(jpeg) BETWEEN 1 AND 2097152)
);
ALTER TABLE studio.public_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio.public_media FORCE ROW LEVEL SECURITY;
CREATE POLICY public_media_api ON studio.public_media TO studio_api USING (true) WITH CHECK (true);
CREATE POLICY public_media_worker ON studio.public_media TO studio_worker
  USING (project_id = studio.scoped_project()) WITH CHECK (project_id = studio.scoped_project());
GRANT SELECT, INSERT ON studio.public_media TO studio_api;
GRANT UPDATE (revoked_at) ON studio.public_media TO studio_api;
GRANT SELECT (id, project_id, asset_id, preview_checksum, revoked_at, width) ON studio.public_media TO studio_worker;
GRANT UPDATE (jpeg,width,height) ON studio.public_media TO studio_worker;

CREATE TABLE studio.editorial_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('case-study','insight')),
  status text NOT NULL CHECK (status IN ('draft','review','published')),
  revision integer NOT NULL CHECK (revision > 0),
  changed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kind,slug)
);
CREATE TABLE studio.case_study_revisions (
  case_id uuid NOT NULL REFERENCES studio.editorial_entries(id),
  revision integer NOT NULL CHECK (revision > 0),
  status text NOT NULL CHECK (status IN ('draft','review','published')),
  title text NOT NULL,
  body text NOT NULL,
  metadata jsonb NOT NULL,
  provenance text NOT NULL,
  service text,
  industry text,
  comparisons jsonb NOT NULL,
  changed_by uuid NOT NULL REFERENCES studio.users(id),
  changed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (case_id,revision)
);
CREATE TABLE studio.case_study_media (
  case_id uuid NOT NULL,
  revision integer NOT NULL,
  media_id uuid NOT NULL REFERENCES studio.public_media(id),
  position integer NOT NULL,
  PRIMARY KEY (case_id,revision,media_id),
  UNIQUE (case_id,revision,position),
  FOREIGN KEY (case_id,revision) REFERENCES studio.case_study_revisions(case_id,revision)
);
CREATE INDEX case_study_media_lookup ON studio.case_study_media(media_id,case_id,revision);
GRANT SELECT, INSERT ON studio.editorial_entries, studio.case_study_revisions, studio.case_study_media TO studio_api;
GRANT UPDATE (status,revision,changed_at) ON studio.editorial_entries TO studio_api;

CREATE VIEW studio.published_editorial WITH (security_invoker = true) AS
  SELECT c.id,c.slug,c.kind,c.revision,c.changed_at,r.title,r.body,r.metadata,r.service,r.industry,r.comparisons
  FROM studio.editorial_entries c JOIN studio.case_study_revisions r ON r.case_id=c.id AND r.revision=c.revision
  WHERE c.status='published' AND r.status='published'
    AND NOT EXISTS (
      SELECT 1 FROM studio.case_study_media a JOIN studio.public_media m ON m.id=a.media_id
      WHERE a.case_id=c.id AND a.revision=c.revision AND (m.revoked_at IS NOT NULL OR m.width IS NULL)
    );
GRANT SELECT ON studio.published_editorial TO studio_api;
