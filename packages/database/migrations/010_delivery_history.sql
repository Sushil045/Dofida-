CREATE TRIGGER delivery_manifest_immutable BEFORE UPDATE ON studio.delivery_releases FOR EACH ROW EXECUTE FUNCTION studio.guard_immutable('withdrawn_at,acknowledged_at');
CREATE TRIGGER delivery_item_immutable BEFORE UPDATE ON studio.delivery_items FOR EACH ROW EXECUTE FUNCTION studio.guard_immutable('');
REVOKE DELETE ON studio.delivery_releases,studio.delivery_items FROM studio_api;
