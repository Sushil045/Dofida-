ALTER TABLE studio.download_tickets ADD UNIQUE(id,session_id);
CREATE TABLE studio.download_redemptions (
  ticket_id uuid PRIMARY KEY,
  session_id uuid NOT NULL,
  redeemed_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(ticket_id,session_id) REFERENCES studio.download_tickets(id,session_id) ON DELETE CASCADE
);
ALTER TABLE studio.download_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio.download_redemptions FORCE ROW LEVEL SECURITY;
CREATE POLICY download_redemption_session ON studio.download_redemptions TO studio_api
  USING (session_id::text=current_setting('studio.session_id',true))
  WITH CHECK (session_id::text=current_setting('studio.session_id',true));
GRANT SELECT, INSERT ON studio.download_redemptions TO studio_api;
