-- F18-01: addresses that bounced or complained are never mailed again, including on retries.
-- Recipients are stored only as a keyed hash.
CREATE TABLE studio.mail_suppressions (
  recipient_hash text PRIMARY KEY CHECK (recipient_hash ~ '^[0-9a-f]{64}$'),
  reason text NOT NULL CHECK (reason IN ('bounce','complaint','unsubscribe')),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE studio.mail_suppressions ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio.mail_suppressions FORCE ROW LEVEL SECURITY;
CREATE POLICY mail_suppressions_worker ON studio.mail_suppressions TO studio_worker USING (true) WITH CHECK (true);
GRANT SELECT,INSERT ON studio.mail_suppressions TO studio_worker;
REVOKE ALL ON studio.mail_suppressions FROM studio_api;
GRANT SELECT,INSERT,UPDATE ON studio.rate_buckets TO studio_worker;
