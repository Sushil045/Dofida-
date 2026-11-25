CREATE FUNCTION studio.tracking_login_target(reference text)
RETURNS TABLE(project_id uuid, email text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
  SELECT p.id,u.email
  FROM studio.projects p
  JOIN studio.order_items i ON i.id=p.order_item_id
  JOIN studio.orders o ON o.id=i.order_id AND o.client_id=p.client_id
  JOIN studio.users u ON u.id=o.buyer_id
  JOIN studio.client_members m ON m.client_id=p.client_id AND m.user_id=u.id
  WHERE p.tracking_reference=reference AND u.role='customer' AND NOT u.disabled
    AND m.revoked_at IS NULL
$body$;
ALTER FUNCTION studio.tracking_login_target(text) OWNER TO studio_policy;
REVOKE ALL ON FUNCTION studio.tracking_login_target(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION studio.tracking_login_target(text) TO studio_api;
