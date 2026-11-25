ALTER TABLE studio.approvals
  DROP CONSTRAINT approvals_decision_check,
  ADD CONSTRAINT approvals_decision_check
    CHECK (decision IN ('approved', 'changes_requested', 'revoked')),
  ADD COLUMN version_revision integer,
  ADD COLUMN terms_hash text CHECK (terms_hash ~ '^[a-f0-9]{64}$'),
  ADD COLUMN idempotency_key_digest text CHECK (idempotency_key_digest ~ '^[a-f0-9]{64}$');

CREATE INDEX approvals_latest ON studio.approvals (version_id, created_at DESC, id DESC);

ALTER TABLE studio.deliverables ADD COLUMN review_version_number integer NOT NULL DEFAULT 0;
UPDATE studio.deliverables d SET review_version_number = v.latest
FROM (SELECT deliverable_id, max(number) AS latest FROM studio.versions
      WHERE published_at IS NOT NULL GROUP BY deliverable_id) v
WHERE d.id = v.deliverable_id;

CREATE FUNCTION studio.freeze_published_version_assets() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, studio
AS $$
DECLARE published timestamptz;
BEGIN
  IF current_user IN ('studio_api', 'studio_worker') THEN
    IF TG_OP <> 'INSERT' THEN
      SELECT published_at INTO published FROM studio.versions WHERE id = OLD.version_id FOR SHARE;
      IF published IS NOT NULL THEN
        RAISE EXCEPTION 'Published version assets are immutable' USING ERRCODE = '23514';
      END IF;
    END IF;
    IF TG_OP <> 'DELETE' THEN
      SELECT published_at INTO published FROM studio.versions WHERE id = NEW.version_id FOR SHARE;
      IF published IS NOT NULL THEN
        RAISE EXCEPTION 'Published version assets are immutable' USING ERRCODE = '23514';
      END IF;
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER freeze_published_version_assets
BEFORE INSERT OR UPDATE OR DELETE ON studio.version_assets
FOR EACH ROW EXECUTE FUNCTION studio.freeze_published_version_assets();
