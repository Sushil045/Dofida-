CREATE TABLE studio.project_messages (
  sequence bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  project_id uuid NOT NULL REFERENCES studio.projects(id),
  author_id uuid NOT NULL REFERENCES studio.users(id),
  visibility text NOT NULL CHECK (visibility IN ('client','internal')),
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 5000),
  replaces bigint,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(project_id,sequence),
  UNIQUE(replaces),
  FOREIGN KEY(project_id,replaces) REFERENCES studio.project_messages(project_id,sequence)
);
CREATE INDEX project_messages_timeline ON studio.project_messages(project_id,sequence);
CREATE TABLE studio.project_message_cursors (
  project_id uuid NOT NULL REFERENCES studio.projects(id),
  user_id uuid NOT NULL REFERENCES studio.users(id),
  sequence bigint NOT NULL,
  PRIMARY KEY(project_id,user_id),
  FOREIGN KEY(project_id,sequence) REFERENCES studio.project_messages(project_id,sequence)
);

ALTER TABLE studio.project_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio.project_messages FORCE ROW LEVEL SECURITY;
CREATE POLICY project_messages_read ON studio.project_messages FOR SELECT TO studio_api USING (
  studio.scoped_project() IS NULL AND studio.can_project(project_id)
  AND (visibility='client' OR (studio.is_staff() AND studio.project_access(project_id,'edit')))
);
CREATE POLICY project_messages_create ON studio.project_messages FOR INSERT TO studio_api WITH CHECK (
  studio.scoped_project() IS NULL AND author_id=studio.actor_id() AND studio.project_access(project_id,'edit')
  AND (visibility='client' OR studio.is_staff())
);
CREATE POLICY project_messages_parent_guard ON studio.project_messages AS RESTRICTIVE FOR INSERT TO studio_api WITH CHECK (
  replaces IS NULL OR EXISTS (
    SELECT 1 FROM studio.project_messages parent
    WHERE parent.sequence=project_messages.replaces AND parent.project_id=project_messages.project_id
      AND parent.author_id=project_messages.author_id AND parent.visibility=project_messages.visibility
  )
);
GRANT SELECT, INSERT ON studio.project_messages TO studio_api;
GRANT USAGE ON SEQUENCE studio.project_messages_sequence_seq TO studio_api;

ALTER TABLE studio.project_message_cursors ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio.project_message_cursors FORCE ROW LEVEL SECURITY;
CREATE POLICY project_message_cursor_owner ON studio.project_message_cursors TO studio_api
  USING (studio.scoped_project() IS NULL AND user_id=studio.actor_id() AND studio.can_project(project_id))
  WITH CHECK (studio.scoped_project() IS NULL AND user_id=studio.actor_id() AND EXISTS (
    SELECT 1 FROM studio.project_messages m
    WHERE m.project_id=project_message_cursors.project_id AND m.sequence=project_message_cursors.sequence
  ));
GRANT SELECT, INSERT, UPDATE ON studio.project_message_cursors TO studio_api;
