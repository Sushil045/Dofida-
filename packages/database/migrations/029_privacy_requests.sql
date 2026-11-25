CREATE TABLE studio.privacy_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES studio.users(id),
  kind text NOT NULL CHECK(kind IN ('access','correction','erasure')),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
CREATE UNIQUE INDEX privacy_request_open ON studio.privacy_requests(user_id,kind) WHERE resolved_at IS NULL;
ALTER TABLE studio.privacy_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio.privacy_requests FORCE ROW LEVEL SECURITY;
CREATE POLICY privacy_requests_read ON studio.privacy_requests FOR SELECT TO studio_api USING (
  user_id=studio.actor_id() AND studio.scoped_project() IS NULL AND studio.actor_role()='customer'
);
CREATE POLICY privacy_requests_create ON studio.privacy_requests FOR INSERT TO studio_api WITH CHECK (
  user_id=studio.actor_id() AND studio.scoped_project() IS NULL AND studio.actor_role()='customer'
  AND resolved_at IS NULL
);
GRANT SELECT,INSERT ON studio.privacy_requests TO studio_api;
