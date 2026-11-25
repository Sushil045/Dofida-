CREATE FUNCTION studio.can_approve_project(pid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $$ SELECT studio.can_project(pid) AND (EXISTS(SELECT 1 FROM studio.projects p JOIN studio.client_members m ON p.client_id=m.client_id WHERE p.id=pid AND m.user_id=studio.actor_id() AND m.role IN('buyer','approver')) OR EXISTS(SELECT 1 FROM studio.project_members WHERE project_id=pid AND user_id=studio.actor_id() AND role='approver')) $$;
ALTER FUNCTION studio.can_approve_project(uuid) OWNER TO studio_policy;
REVOKE ALL ON FUNCTION studio.can_approve_project(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION studio.can_approve_project(uuid) TO studio_api,studio_worker,studio_policy;
DROP POLICY versions_update ON studio.versions;
CREATE POLICY versions_update ON studio.versions FOR UPDATE USING(studio.can_project(project_id) AND (studio.is_staff() OR (published_at IS NOT NULL AND withdrawn_at IS NULL AND studio.can_approve_project(project_id)))) WITH CHECK(studio.can_project(project_id));
CREATE FUNCTION studio.customer_version_columns() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
  IF NOT studio.is_staff() AND (to_jsonb(NEW)-'revision') IS DISTINCT FROM (to_jsonb(OLD)-'revision') THEN RAISE EXCEPTION 'Customer review cannot change version publication' USING ERRCODE='42501';END IF;RETURN NEW;
END $$;
CREATE TRIGGER customer_version_columns BEFORE UPDATE ON studio.versions FOR EACH ROW EXECUTE FUNCTION studio.customer_version_columns();
REVOKE ALL ON FUNCTION studio.customer_version_columns() FROM PUBLIC;
