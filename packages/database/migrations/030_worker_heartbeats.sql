CREATE TABLE studio.worker_heartbeats (
  lane text PRIMARY KEY CHECK(lane IN ('media','mail','billing')),
  status text NOT NULL CHECK(status IN ('running','recovery_hold')),
  seen_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE studio.worker_heartbeats ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio.worker_heartbeats FORCE ROW LEVEL SECURITY;
CREATE POLICY heartbeat_worker ON studio.worker_heartbeats TO studio_worker
  USING(true) WITH CHECK(true);
CREATE POLICY heartbeat_owner ON studio.worker_heartbeats FOR SELECT TO studio_api
  USING(studio.actor_role()='owner' AND studio.is_staff() AND studio.scoped_project() IS NULL);
GRANT SELECT,INSERT,UPDATE ON studio.worker_heartbeats TO studio_worker;
GRANT SELECT ON studio.worker_heartbeats TO studio_api;
