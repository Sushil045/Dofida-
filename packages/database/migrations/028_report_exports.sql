CREATE TABLE studio.finance_report_exports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES studio.clients(id),
  requested_by uuid NOT NULL REFERENCES studio.users(id),
  report jsonb NOT NULL CHECK(jsonb_typeof(report)='object' AND octet_length(report::text)<=65536),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now()+interval '15 minutes'
);
ALTER TABLE studio.finance_report_exports ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio.finance_report_exports FORCE ROW LEVEL SECURITY;
CREATE POLICY finance_export_read ON studio.finance_report_exports FOR SELECT TO studio_api USING (
  requested_by=studio.actor_id() AND studio.staff_in_org(client_id) AND studio.actor_role() IN ('owner','finance')
  AND expires_at>now()
);
CREATE POLICY finance_export_create ON studio.finance_report_exports FOR INSERT TO studio_api WITH CHECK (
  requested_by=studio.actor_id() AND studio.staff_in_org(client_id) AND studio.actor_role() IN ('owner','finance')
  AND expires_at=now()+interval '15 minutes'
);
GRANT SELECT,INSERT ON studio.finance_report_exports TO studio_api;
