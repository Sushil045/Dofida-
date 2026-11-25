CREATE TABLE studio.submitted_brief_snapshots (
  project_id uuid NOT NULL,
  brief_id uuid NOT NULL,
  revision integer NOT NULL CHECK (revision > 0),
  answers jsonb NOT NULL,
  template_schema jsonb,
  order_item_id uuid NOT NULL REFERENCES studio.order_items(id),
  scope_revision_id uuid,
  asset_ids uuid[] NOT NULL,
  completed_at timestamptz NOT NULL,
  recorded_by uuid REFERENCES studio.users(id),
  override_reason text,
  PRIMARY KEY (brief_id, revision),
  FOREIGN KEY (project_id, brief_id) REFERENCES studio.brief_submissions(project_id,id),
  FOREIGN KEY (project_id, scope_revision_id) REFERENCES studio.scope_revisions(project_id,id)
);

-- Seed only the last completed version that actually exists for older records.
INSERT INTO studio.submitted_brief_snapshots
  (project_id,brief_id,revision,answers,template_schema,order_item_id,scope_revision_id,asset_ids,completed_at,override_reason)
SELECT b.project_id,b.id,b.revision,b.answers,t.schema,p.order_item_id,p.active_scope_id,
       ARRAY(SELECT a.asset_id FROM studio.brief_assets a WHERE a.brief_id=b.id ORDER BY a.asset_id),
       b.completed_at,b.override_reason
FROM studio.brief_submissions b
JOIN studio.projects p ON p.id=b.project_id
LEFT JOIN studio.brief_templates t ON t.id=b.template_id
WHERE b.completed_at IS NOT NULL;

ALTER TABLE studio.submitted_brief_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio.submitted_brief_snapshots FORCE ROW LEVEL SECURITY;
CREATE POLICY submitted_brief_read ON studio.submitted_brief_snapshots FOR SELECT TO studio_api
  USING (studio.can_project(project_id));
CREATE POLICY submitted_brief_insert ON studio.submitted_brief_snapshots FOR INSERT TO studio_api
  WITH CHECK (studio.can_project(project_id) AND pg_trigger_depth() > 0 AND recorded_by = studio.actor_id());
GRANT SELECT, INSERT ON studio.submitted_brief_snapshots TO studio_api;

CREATE FUNCTION studio.record_submitted_brief() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, studio AS $body$
BEGIN
  INSERT INTO studio.submitted_brief_snapshots
    (project_id,brief_id,revision,answers,template_schema,order_item_id,scope_revision_id,asset_ids,completed_at,recorded_by,override_reason)
  SELECT NEW.project_id,NEW.id,NEW.revision,NEW.answers,
         (SELECT t.schema FROM studio.brief_templates t WHERE t.id=NEW.template_id),
         p.order_item_id,p.active_scope_id,
         ARRAY(SELECT a.asset_id FROM studio.brief_assets a WHERE a.brief_id=NEW.id ORDER BY a.asset_id),
         NEW.completed_at,studio.actor_id(),NEW.override_reason
  FROM studio.projects p WHERE p.id=NEW.project_id;
  RETURN NEW;
END
$body$;
REVOKE ALL ON FUNCTION studio.record_submitted_brief() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION studio.record_submitted_brief() TO studio_api;
CREATE TRIGGER submitted_brief_snapshot
  AFTER UPDATE OF completed_at ON studio.brief_submissions
  FOR EACH ROW WHEN (NEW.completed_at IS NOT NULL AND NEW.revision > OLD.revision)
  EXECUTE FUNCTION studio.record_submitted_brief();
