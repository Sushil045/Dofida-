CREATE TABLE studio.delivery_notices (
  release_id uuid PRIMARY KEY REFERENCES studio.delivery_releases(id),
  project_id uuid NOT NULL REFERENCES studio.projects(id),
  recipient_id uuid NOT NULL REFERENCES studio.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);
CREATE INDEX delivery_notices_recipient ON studio.delivery_notices(recipient_id,created_at DESC,release_id);
ALTER TABLE studio.delivery_notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio.delivery_notices FORCE ROW LEVEL SECURITY;
CREATE POLICY delivery_notice_read ON studio.delivery_notices FOR SELECT TO studio_api USING (
  recipient_id=studio.actor_id() AND studio.scoped_project() IS NULL AND studio.can_project(project_id)
);
CREATE POLICY delivery_notice_create ON studio.delivery_notices FOR INSERT TO studio_api WITH CHECK (
  studio.project_access(project_id,'manage') AND EXISTS (
    SELECT 1 FROM studio.delivery_releases r
    JOIN studio.projects p ON p.id=r.project_id
    JOIN studio.order_items i ON i.id=p.order_item_id
    JOIN studio.orders o ON o.id=i.order_id
    WHERE r.id=release_id AND r.project_id=delivery_notices.project_id AND o.buyer_id=recipient_id
  )
);
CREATE POLICY delivery_notice_mark ON studio.delivery_notices FOR UPDATE TO studio_api
  USING (recipient_id=studio.actor_id() AND studio.scoped_project() IS NULL AND studio.can_project(project_id));
CREATE TRIGGER delivery_notice_immutable BEFORE UPDATE ON studio.delivery_notices
FOR EACH ROW EXECUTE FUNCTION studio.guard_immutable('read_at');
GRANT SELECT, INSERT, UPDATE ON studio.delivery_notices TO studio_api;

CREATE TABLE studio.notification_preferences (
  user_id uuid PRIMARY KEY REFERENCES studio.users(id),
  marketing_email boolean NOT NULL DEFAULT false,
  marketing_whatsapp boolean NOT NULL DEFAULT false
);
ALTER TABLE studio.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio.notification_preferences FORCE ROW LEVEL SECURITY;
CREATE POLICY notification_preferences_owner ON studio.notification_preferences TO studio_api
  USING (user_id=studio.actor_id() AND studio.scoped_project() IS NULL)
  WITH CHECK (user_id=studio.actor_id() AND studio.scoped_project() IS NULL);
GRANT SELECT, INSERT, UPDATE ON studio.notification_preferences TO studio_api;
