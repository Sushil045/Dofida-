-- Retire private sessions created by the former tracking-code email step-up.
UPDATE studio.sessions SET revoked_at=now()
WHERE project_id IS NOT NULL AND grant_id IS NOT NULL AND revoked_at IS NULL;

CREATE SEQUENCE studio.tracking_reference_seq;
ALTER TABLE studio.projects ADD COLUMN tracking_reference text
  NOT NULL DEFAULT ('DF-' || nextval('studio.tracking_reference_seq')::text),
  ADD UNIQUE (tracking_reference);
GRANT USAGE ON SEQUENCE studio.tracking_reference_seq TO studio_api;

ALTER TABLE studio.milestones ADD COLUMN due_at timestamptz,
  ADD COLUMN revision integer NOT NULL DEFAULT 1 CHECK (revision>0);
DROP TRIGGER milestone_definition_immutable ON studio.milestones;
CREATE TRIGGER milestone_definition_immutable BEFORE UPDATE ON studio.milestones FOR EACH ROW
  EXECUTE FUNCTION studio.guard_immutable('state,due_at,revision');

CREATE TABLE studio.project_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES studio.projects(id),
  milestone_id uuid,
  assignee_id uuid,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 200),
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','in_progress','completed')),
  client_visible boolean NOT NULL DEFAULT false,
  due_at timestamptz,
  revision integer NOT NULL DEFAULT 1 CHECK (revision>0),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (project_id,milestone_id) REFERENCES studio.milestones(project_id,id),
  FOREIGN KEY (project_id,assignee_id) REFERENCES studio.project_members(project_id,user_id)
);
CREATE INDEX project_tasks_by_project ON studio.project_tasks(project_id,due_at,id);
ALTER TABLE studio.project_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio.project_tasks FORCE ROW LEVEL SECURITY;
CREATE POLICY task_read ON studio.project_tasks FOR SELECT TO studio_api USING (
  studio.scoped_project() IS NULL AND studio.can_project(project_id)
  AND (client_visible OR studio.project_access(project_id,'manage')
       OR (studio.is_staff() AND assignee_id=studio.actor_id()))
);
CREATE POLICY task_create ON studio.project_tasks FOR INSERT TO studio_api
  WITH CHECK (studio.project_access(project_id,'manage'));
CREATE POLICY task_change ON studio.project_tasks FOR UPDATE TO studio_api
  USING (studio.project_access(project_id,'manage') OR
    (studio.is_staff() AND studio.project_access(project_id,'edit') AND assignee_id=studio.actor_id()))
  WITH CHECK (studio.project_access(project_id,'manage') OR
    (studio.is_staff() AND studio.project_access(project_id,'edit') AND assignee_id=studio.actor_id()));
GRANT SELECT,INSERT,UPDATE ON studio.project_tasks TO studio_api;

CREATE FUNCTION studio.guard_task_update() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,studio AS $body$
BEGIN
  IF NEW.project_id<>OLD.project_id OR NEW.revision<>OLD.revision+1 OR (
    NOT studio.project_access(OLD.project_id,'manage') AND
    (to_jsonb(NEW)-ARRAY['state','revision']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['state','revision'])
  ) THEN RAISE EXCEPTION 'Task update is outside the assigned scope' USING ERRCODE='42501'; END IF;
  RETURN NEW;
END
$body$;
REVOKE ALL ON FUNCTION studio.guard_task_update() FROM PUBLIC;
CREATE TRIGGER task_update_guard BEFORE UPDATE ON studio.project_tasks FOR EACH ROW
  EXECUTE FUNCTION studio.guard_task_update();

CREATE TABLE studio.project_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES studio.projects(id),
  kind text NOT NULL CHECK (kind IN ('stage_changed','eta_changed','order_cancelled','milestone_completed','milestone_reopened')),
  value text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX project_activity_by_project ON studio.project_activity(project_id,created_at DESC,id);
ALTER TABLE studio.project_activity ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio.project_activity FORCE ROW LEVEL SECURITY;
CREATE POLICY project_activity_read ON studio.project_activity FOR SELECT TO studio_api
  USING (studio.scoped_project() IS NULL AND studio.can_project(project_id));
CREATE POLICY project_activity_insert ON studio.project_activity FOR INSERT TO studio_api WITH CHECK (
  studio.project_access(project_id,'manage') OR (kind='order_cancelled' AND studio.can_approve_project(project_id))
);
GRANT SELECT,INSERT ON studio.project_activity TO studio_api;

-- This is the verification seam for F15. The current domain has a single
-- full-order obligation, so partial funding cannot stand in for a deposit.
GRANT SELECT ON studio.payment_attempts,studio.payment_captures,studio.capture_allocations,studio.refunds TO studio_policy;
CREATE POLICY production_attempt_lookup ON studio.payment_attempts FOR SELECT TO studio_policy USING (true);
CREATE POLICY production_capture_lookup ON studio.payment_captures FOR SELECT TO studio_policy USING (true);
CREATE POLICY production_allocation_lookup ON studio.capture_allocations FOR SELECT TO studio_policy USING (true);
CREATE POLICY production_refund_lookup ON studio.refunds FOR SELECT TO studio_policy USING (true);

CREATE FUNCTION studio.project_production_funding(pid uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
  SELECT CASE
    WHEN o.status='cancelled' THEN 'cancelled'
    WHEN obligations.count<>1 OR obligations.total IS DISTINCT FROM o.total_minor THEN 'awaiting_setup'
    WHEN o.total_minor=0 THEN 'not_required'
    WHEN verified.amount>=o.total_minor THEN 'verified'
    ELSE 'awaiting_verification'
  END
  FROM studio.projects p
  JOIN studio.order_items i ON i.id=p.order_item_id
  JOIN studio.orders o ON o.id=i.order_id AND o.client_id=p.client_id
  CROSS JOIN LATERAL (
    SELECT count(*) AS count,sum(amount_minor) AS total FROM studio.payment_obligations WHERE order_id=o.id
  ) obligations
  CROSS JOIN LATERAL (
    SELECT coalesce(sum(greatest(least(al.amount_minor,c.allocated_minor)-c.refunded_minor,0)),0) AS amount
    FROM studio.payment_obligations ob
    JOIN studio.capture_allocations al ON al.obligation_id=ob.id
    JOIN studio.payment_captures c ON c.id=al.capture_id AND c.currency=o.currency
    JOIN studio.payment_attempts a ON a.id=c.attempt_id AND a.obligation_id=ob.id AND a.status='captured'
    WHERE ob.order_id=o.id AND NOT EXISTS (
      SELECT 1 FROM studio.refunds r WHERE r.capture_id=c.id AND r.status IN ('pending','unknown')
    )
  ) verified
  WHERE p.id=pid AND studio.scoped_project() IS NULL AND studio.can_project(p.id)
$body$;

CREATE FUNCTION studio.project_directory_labels(pid uuid)
RETURNS TABLE(organization_name text,brand_name text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
  SELECT c.name,b.name FROM studio.projects p
    JOIN studio.clients c ON c.id=p.client_id
    LEFT JOIN studio.brands b ON b.id=p.brand_id AND b.client_id=p.client_id
    WHERE p.id=pid AND studio.scoped_project() IS NULL AND studio.can_project(p.id)
$body$;

CREATE FUNCTION studio.tracking_rotation_recipient(pid uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
  SELECT u.email FROM studio.projects p JOIN studio.order_items i ON i.id=p.order_item_id
    JOIN studio.orders o ON o.id=i.order_id JOIN studio.users u ON u.id=o.buyer_id
    JOIN studio.client_members m ON m.client_id=p.client_id AND m.user_id=u.id
  WHERE p.id=pid AND studio.project_access(p.id,'manage') AND NOT u.disabled AND m.revoked_at IS NULL
$body$;

DO $body$
DECLARE fn text; role_name text;
BEGIN
  FOREACH fn IN ARRAY ARRAY['project_production_funding(uuid)','project_directory_labels(uuid)','tracking_rotation_recipient(uuid)']
  LOOP
    EXECUTE format('ALTER FUNCTION studio.%s OWNER TO studio_policy',fn);
    EXECUTE format('REVOKE ALL ON FUNCTION studio.%s FROM PUBLIC',fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION studio.%s TO studio_api',fn);
  END LOOP;
  FOREACH role_name IN ARRAY ARRAY['anon','authenticated','service_role','authenticator'] LOOP
    IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=role_name) THEN
      EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA studio FROM %I',role_name);
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA studio FROM %I',role_name);
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA studio FROM %I',role_name);
    END IF;
  END LOOP;
END
$body$;
DROP FUNCTION studio.tracking_recipient(uuid);
