CREATE TABLE studio.better_auth_identity_links (
  subject text PRIMARY KEY CHECK (length(subject) BETWEEN 1 AND 255),
  user_id uuid NOT NULL UNIQUE REFERENCES studio.users(id)
);
REVOKE ALL ON TABLE studio.better_auth_identity_links FROM PUBLIC, studio_api;
GRANT SELECT ON TABLE studio.better_auth_identity_links TO studio_policy;

CREATE FUNCTION studio.better_auth_customer(provider_subject text, verified_email text)
RETURNS TABLE(user_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
  SELECT u.id
    FROM studio.better_auth_identity_links AS l
    JOIN studio.users AS u ON u.id=l.user_id
   WHERE l.subject=provider_subject AND u.email=verified_email
     AND u.role='customer' AND NOT u.disabled
$body$;
ALTER FUNCTION studio.better_auth_customer(text,text) OWNER TO studio_policy;
REVOKE ALL ON FUNCTION studio.better_auth_customer(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION studio.better_auth_customer(text,text) TO studio_api;
