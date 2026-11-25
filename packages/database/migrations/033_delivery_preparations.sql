CREATE FUNCTION studio.delivery_final_obligation(pid uuid) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
  SELECT final.id
  FROM studio.projects p
  JOIN studio.order_items i ON i.id=p.order_item_id AND i.purpose='initial'
  JOIN studio.orders o ON o.id=i.order_id AND o.client_id=p.client_id AND o.status='confirmed'
  JOIN studio.payment_obligations final ON final.order_id=o.id AND final.kind='final' AND final.status='pending'
  WHERE p.id=pid AND studio.actor_role() IN ('owner','manager') AND studio.staff_in_org(p.client_id)
    AND studio.project_production_funding(p.id)='verified'
    AND EXISTS (SELECT 1 FROM studio.brief_submissions b WHERE b.project_id=p.id AND b.completed_at IS NOT NULL)
$body$;
ALTER FUNCTION studio.delivery_final_obligation(uuid) OWNER TO studio_policy;
REVOKE ALL ON FUNCTION studio.delivery_final_obligation(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION studio.delivery_final_obligation(uuid) TO studio_api;

CREATE TABLE studio.delivery_preparations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES studio.projects(id),
  final_obligation_id uuid NOT NULL REFERENCES studio.payment_obligations(id),
  scope_id uuid NOT NULL REFERENCES studio.scope_revisions(id),
  project_revision integer NOT NULL CHECK (project_revision>0),
  manifest_digest text NOT NULL CHECK (manifest_digest ~ '^[0-9a-f]{64}$'),
  recovery_bucket text NOT NULL CHECK (length(recovery_bucket) BETWEEN 1 AND 255),
  recovery_region text NOT NULL CHECK (length(recovery_region) BETWEEN 1 AND 100),
  recovery_origin text,
  items jsonb NOT NULL CHECK (jsonb_typeof(items)='array' AND jsonb_array_length(items) BETWEEN 1 AND 300),
  prepared_by uuid NOT NULL REFERENCES studio.users(id),
  prepared_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id,manifest_digest)
);
ALTER TABLE studio.delivery_preparations ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio.delivery_preparations FORCE ROW LEVEL SECURITY;
CREATE POLICY preparation_staff_read ON studio.delivery_preparations FOR SELECT TO studio_api USING (
  studio.actor_role() IN ('owner','manager') AND studio.project_access(project_id,'edit')
);
CREATE POLICY preparation_staff_record ON studio.delivery_preparations FOR INSERT TO studio_api WITH CHECK (
  prepared_by=studio.actor_id() AND final_obligation_id=studio.delivery_final_obligation(project_id)
  AND EXISTS (SELECT 1 FROM studio.projects p
    WHERE p.id=project_id AND p.active_scope_id=scope_id AND p.revision=project_revision)
);
GRANT SELECT, INSERT ON studio.delivery_preparations TO studio_api;
