-- An INSERT ... RETURNING policy cannot rely on a STABLE function finding
-- the newly inserted project in the same statement snapshot. Authorize the
-- existing customer membership directly, while retaining scoped reads.
CREATE FUNCTION studio.is_client_member(cid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $$ SELECT studio.scoped_project() IS NULL AND EXISTS(SELECT 1 FROM studio.client_members WHERE client_id=cid AND user_id=studio.actor_id()) $$;
ALTER FUNCTION studio.is_client_member(uuid) OWNER TO studio_policy;
REVOKE ALL ON FUNCTION studio.is_client_member(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION studio.is_client_member(uuid) TO studio_api,studio_worker,studio_policy;
DROP POLICY project_scope ON studio.projects;
CREATE POLICY project_scope ON studio.projects USING(studio.is_client_member(client_id) OR studio.can_project(id)) WITH CHECK(studio.is_client_member(client_id) OR studio.is_manager());
