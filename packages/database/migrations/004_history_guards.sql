CREATE UNIQUE INDEX scope_one_active ON studio.scope_revisions(project_id) WHERE status='active';
CREATE FUNCTION studio.guard_immutable() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
  IF (to_jsonb(NEW)-string_to_array(TG_ARGV[0],',')) IS DISTINCT FROM (to_jsonb(OLD)-string_to_array(TG_ARGV[0],',')) THEN
    RAISE EXCEPTION 'Historical fields are immutable' USING ERRCODE='23514';
  END IF;RETURN NEW;
END $$;
CREATE TRIGGER order_snapshot_immutable BEFORE UPDATE ON studio.orders FOR EACH ROW EXECUTE FUNCTION studio.guard_immutable('status');
CREATE TRIGGER project_owner_immutable BEFORE UPDATE ON studio.projects FOR EACH ROW EXECUTE FUNCTION studio.guard_immutable('status,prior_status,eta_at,revision,active_scope_id,updated_at,title');
CREATE TRIGGER package_snapshot_immutable BEFORE UPDATE ON studio.package_revisions FOR EACH ROW WHEN(OLD.published) EXECUTE FUNCTION studio.guard_immutable('');
CREATE TRIGGER quote_snapshot_immutable BEFORE UPDATE ON studio.quote_revisions FOR EACH ROW WHEN(OLD.sent_at IS NOT NULL) EXECUTE FUNCTION studio.guard_immutable('');
CREATE TRIGGER scope_definition_immutable BEFORE UPDATE ON studio.scope_revisions FOR EACH ROW WHEN(OLD.status IN('active','superseded')) EXECUTE FUNCTION studio.guard_immutable('status');
CREATE TRIGGER milestone_definition_immutable BEFORE UPDATE ON studio.milestones FOR EACH ROW EXECUTE FUNCTION studio.guard_immutable('state');
CREATE TRIGGER version_published_immutable BEFORE UPDATE ON studio.versions FOR EACH ROW WHEN(OLD.published_at IS NOT NULL) EXECUTE FUNCTION studio.guard_immutable('withdrawn_at,revision');
CREATE TRIGGER clean_asset_immutable BEFORE UPDATE ON studio.assets FOR EACH ROW WHEN(OLD.state='clean') EXECUTE FUNCTION studio.guard_immutable('state');
REVOKE ALL ON FUNCTION studio.guard_immutable() FROM PUBLIC;
