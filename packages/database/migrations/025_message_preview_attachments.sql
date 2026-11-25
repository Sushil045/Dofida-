CREATE TABLE studio.project_message_attachments (
  project_id uuid NOT NULL,
  message_sequence bigint NOT NULL,
  asset_id uuid NOT NULL,
  PRIMARY KEY(message_sequence,asset_id),
  FOREIGN KEY(project_id,message_sequence) REFERENCES studio.project_messages(project_id,sequence),
  FOREIGN KEY(project_id,asset_id) REFERENCES studio.assets(project_id,id)
);
CREATE INDEX project_message_attachments_asset ON studio.project_message_attachments(asset_id);
ALTER TABLE studio.project_message_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio.project_message_attachments FORCE ROW LEVEL SECURITY;
CREATE POLICY message_attachments_read ON studio.project_message_attachments FOR SELECT TO studio_api USING (
  EXISTS (SELECT 1 FROM studio.project_messages m WHERE m.project_id=project_message_attachments.project_id
    AND m.sequence=message_sequence)
);
CREATE POLICY message_attachments_insert ON studio.project_message_attachments FOR INSERT TO studio_api WITH CHECK (
  EXISTS (SELECT 1 FROM studio.project_messages m WHERE m.project_id=project_message_attachments.project_id
    AND m.sequence=message_sequence AND m.author_id=studio.actor_id())
  AND EXISTS (
    SELECT 1 FROM studio.assets a JOIN studio.asset_variants v ON v.asset_id=a.id AND v.kind='preview'
    WHERE a.id=project_message_attachments.asset_id AND a.project_id=project_message_attachments.project_id
      AND a.owner_id=studio.actor_id() AND a.state='clean' AND a.kind IN ('image','video')
  )
);
GRANT SELECT, INSERT ON studio.project_message_attachments TO studio_api;
