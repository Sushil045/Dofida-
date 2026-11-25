-- Financial customer scope is narrower than project collaboration scope.
CREATE OR REPLACE FUNCTION studio.can_client(cid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $$
 SELECT studio.scoped_project() IS NULL AND (studio.is_manager() OR (studio.is_staff() AND studio.actor_role()='finance') OR EXISTS(SELECT 1 FROM studio.client_members WHERE client_id=cid AND user_id=studio.actor_id() AND role='buyer'))
$$;

-- Return only readiness flags to project collaborators, without financial rows.
GRANT SELECT ON studio.order_items,studio.orders,studio.payment_obligations,studio.brief_submissions TO studio_policy;
CREATE FUNCTION studio.project_ready(pid uuid) RETURNS TABLE(brief_ready boolean,paid boolean) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $$
 SELECT b.completed_at IS NOT NULL, EXISTS(SELECT 1 FROM studio.payment_obligations o JOIN studio.order_items i ON o.order_id=i.order_id WHERE i.id=p.order_item_id) AND NOT EXISTS(SELECT 1 FROM studio.payment_obligations o JOIN studio.order_items i ON o.order_id=i.order_id WHERE i.id=p.order_item_id AND o.status<>'satisfied')
 FROM studio.projects p LEFT JOIN studio.brief_submissions b ON b.project_id=p.id WHERE p.id=pid AND studio.can_project(pid)
$$;
ALTER FUNCTION studio.project_ready(uuid) OWNER TO studio_policy;
REVOKE ALL ON FUNCTION studio.project_ready(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION studio.project_ready(uuid) TO studio_api,studio_worker;

-- Recipient lookup is internal to the verified tracking challenge flow.
CREATE FUNCTION studio.tracking_recipient(pid uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $$
 SELECT u.email FROM studio.projects p JOIN studio.order_items i ON i.id=p.order_item_id JOIN studio.orders o ON o.id=i.order_id JOIN studio.users u ON u.id=o.buyer_id WHERE p.id=pid AND studio.scoped_project()=pid AND studio.can_project(pid)
$$;
ALTER FUNCTION studio.tracking_recipient(uuid) OWNER TO studio_policy;
REVOKE ALL ON FUNCTION studio.tracking_recipient(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION studio.tracking_recipient(uuid) TO studio_api;
