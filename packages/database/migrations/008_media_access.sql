CREATE TABLE studio.download_tickets(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),token_digest text UNIQUE NOT NULL,session_id uuid NOT NULL REFERENCES studio.sessions(id),asset_id uuid NOT NULL REFERENCES studio.assets(id),variant text NOT NULL CHECK(variant IN('preview','original')),release_id uuid REFERENCES studio.delivery_releases(id),expires_at timestamptz NOT NULL);
GRANT SELECT,INSERT,DELETE ON studio.download_tickets TO studio_api;
CREATE INDEX download_ticket_expiry ON studio.download_tickets(expires_at);
GRANT SELECT ON studio.upload_sessions,studio.projects,studio.deliverables,studio.version_assets,studio.versions,studio.delivery_releases,studio.delivery_items TO studio_worker;
GRANT SELECT,INSERT,UPDATE ON studio.asset_variants TO studio_worker;
GRANT SELECT ON studio.upload_sessions TO studio_policy;
CREATE FUNCTION studio.upload_project(uid uuid,proof text) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $$
 SELECT project_id FROM studio.upload_sessions WHERE id=uid AND token_digest=proof AND expires_at>now() AND completed_at IS NULL
$$;
ALTER FUNCTION studio.upload_project(uuid,text) OWNER TO studio_policy;
REVOKE ALL ON FUNCTION studio.upload_project(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION studio.upload_project(uuid,text) TO studio_api;
