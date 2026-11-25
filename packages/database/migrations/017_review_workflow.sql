-- F11: additive review metadata and parent-bound visibility. Tested on disposable databases.
ALTER TABLE studio.review_threads ADD COLUMN visibility text NOT NULL DEFAULT 'client' CHECK(visibility IN('client','internal'));
ALTER TABLE studio.review_threads ADD COLUMN page integer;
ALTER TABLE studio.review_threads ADD COLUMN asset_id uuid;
ALTER TABLE studio.review_threads ADD CONSTRAINT review_anchor_asset_fk FOREIGN KEY(project_id,asset_id) REFERENCES studio.assets(project_id,id);
ALTER TABLE studio.review_threads ADD COLUMN mentions uuid[] NOT NULL DEFAULT '{}';
ALTER TABLE studio.review_threads DROP CONSTRAINT review_threads_kind_check;
ALTER TABLE studio.review_threads DROP CONSTRAINT review_threads_check;
ALTER TABLE studio.review_threads ADD CONSTRAINT review_anchor_valid CHECK(
 (kind='general' AND x IS NULL AND y IS NULL AND time_ms IS NULL AND page IS NULL) OR
 (kind='image' AND x IS NOT NULL AND y IS NOT NULL AND x BETWEEN 0 AND 1 AND y BETWEEN 0 AND 1 AND time_ms IS NULL AND page IS NULL) OR
 (kind='video' AND time_ms IS NOT NULL AND time_ms>=0 AND x IS NULL AND y IS NULL AND page IS NULL) OR
 (kind='pdf' AND page IS NOT NULL AND page BETWEEN 1 AND 10000 AND x IS NULL AND y IS NULL AND time_ms IS NULL));
ALTER TABLE studio.review_threads ADD CONSTRAINT review_mention_limit CHECK(cardinality(mentions)<=20);
ALTER TABLE studio.revision_requests ADD COLUMN classification text NOT NULL DEFAULT 'included' CHECK(classification IN('included','defect'));

DROP POLICY project_select ON studio.review_threads;
DROP POLICY project_write ON studio.review_threads;
CREATE POLICY review_thread_read ON studio.review_threads FOR SELECT USING(
 studio.can_project(project_id) AND (visibility='client' OR studio.is_staff()) AND EXISTS(
 SELECT 1 FROM studio.versions v WHERE v.id=version_id AND (studio.is_staff() OR (v.published_at IS NOT NULL AND v.withdrawn_at IS NULL))));
CREATE POLICY review_thread_insert ON studio.review_threads FOR INSERT WITH CHECK(
 studio.project_access(project_id,'edit') AND author_id=studio.actor_id() AND (visibility='client' OR studio.is_staff()) AND EXISTS(
 SELECT 1 FROM studio.versions v WHERE v.id=version_id AND (studio.is_staff() OR (v.published_at IS NOT NULL AND v.withdrawn_at IS NULL))));
CREATE POLICY review_thread_resolve ON studio.review_threads FOR UPDATE USING(
 studio.project_access(project_id,'edit') AND (visibility='client' OR studio.is_staff()) AND EXISTS(
 SELECT 1 FROM studio.versions v WHERE v.id=version_id AND (studio.is_staff() OR (v.published_at IS NOT NULL AND v.withdrawn_at IS NULL))))
 WITH CHECK(studio.project_access(project_id,'edit') AND (visibility='client' OR studio.is_staff()));
CREATE TRIGGER review_thread_history BEFORE UPDATE ON studio.review_threads FOR EACH ROW EXECUTE FUNCTION studio.guard_immutable('resolved_at');

DROP POLICY project_select ON studio.review_comments;
DROP POLICY project_write ON studio.review_comments;
CREATE POLICY review_comment_read ON studio.review_comments FOR SELECT USING(
 studio.can_project(project_id) AND EXISTS(SELECT 1 FROM studio.review_threads t WHERE t.id=thread_id AND t.project_id=review_comments.project_id));
CREATE POLICY review_comment_insert ON studio.review_comments FOR INSERT WITH CHECK(
 studio.project_access(project_id,'edit') AND author_id=studio.actor_id() AND EXISTS(SELECT 1 FROM studio.review_threads t WHERE t.id=thread_id AND t.project_id=review_comments.project_id));
REVOKE UPDATE,DELETE ON studio.review_comments FROM studio_api;
REVOKE DELETE ON studio.review_threads FROM studio_api;
CREATE INDEX review_threads_visibility ON studio.review_threads(version_id,visibility,created_at,id);

CREATE POLICY revision_classification_guard ON studio.revision_requests AS RESTRICTIVE FOR INSERT
 WITH CHECK(actor_id=studio.actor_id() AND (classification='included' OR studio.is_staff()));
CREATE POLICY revision_staff_update ON studio.revision_requests AS RESTRICTIVE FOR UPDATE
 USING(studio.is_staff()) WITH CHECK(studio.is_staff());
CREATE TRIGGER revision_request_history BEFORE UPDATE ON studio.revision_requests FOR EACH ROW EXECUTE FUNCTION studio.guard_immutable('state');
