-- Keep existing organization IDs and order/project history.
ALTER TABLE studio.clients ADD COLUMN project_visibility text NOT NULL DEFAULT 'assigned'
  CHECK (project_visibility IN ('assigned', 'organization'));
ALTER TABLE studio.users DROP CONSTRAINT users_role_check;
ALTER TABLE studio.users ADD CHECK (role IN ('customer','creative','manager','owner','finance','support'));
ALTER TABLE studio.client_members DROP CONSTRAINT client_members_role_check;
ALTER TABLE studio.client_members ADD CHECK (role IN ('buyer','editor','approver','viewer','billing'));
ALTER TABLE studio.client_members ADD COLUMN revoked_at timestamptz;
ALTER TABLE studio.project_members ADD COLUMN revoked_at timestamptz;
CREATE INDEX ON studio.client_members(user_id,client_id) WHERE revoked_at IS NULL;

CREATE TABLE studio.brands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES studio.clients(id),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  UNIQUE (client_id,id)
);
ALTER TABLE studio.projects ADD COLUMN brand_id uuid,
  ADD FOREIGN KEY (client_id,brand_id) REFERENCES studio.brands(client_id,id);

CREATE TABLE studio.staff_client_members (
  client_id uuid NOT NULL REFERENCES studio.clients(id),
  user_id uuid NOT NULL REFERENCES studio.users(id),
  revoked_at timestamptz,
  PRIMARY KEY (client_id,user_id)
);
CREATE TABLE studio.client_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES studio.clients(id),
  email text NOT NULL CHECK (email=lower(email)),
  role text NOT NULL CHECK (role IN ('editor','approver','viewer','billing')),
  token_digest text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz
);

-- The historic function owner now relies on named policies instead of BYPASSRLS.
ALTER ROLE studio_policy NOBYPASSRLS;
DO $body$
DECLARE item record;
BEGIN
  FOR item IN SELECT tablename,policyname FROM pg_policies WHERE schemaname='studio' AND roles=ARRAY['public']::name[]
  LOOP
    EXECUTE format('ALTER POLICY %I ON studio.%I TO studio_api,studio_worker',item.policyname,item.tablename);
  END LOOP;
END
$body$;

GRANT SELECT ON studio.clients,studio.staff_client_members,studio.sessions,studio.brands,
  studio.client_invitations,studio.tracking_grants,studio.tracking_sessions,studio.download_tickets TO studio_policy;
GRANT INSERT ON studio.clients,studio.client_members,studio.client_invitations,studio.staff_client_members,
  studio.audit_events TO studio_policy;
GRANT UPDATE(revoked_at) ON studio.client_members,studio.staff_client_members TO studio_policy;
GRANT UPDATE(accepted_at) ON studio.client_invitations TO studio_policy;
GRANT UPDATE(project_visibility) ON studio.clients TO studio_policy;
GRANT USAGE, SELECT ON SEQUENCE studio.audit_events_id_seq TO studio_policy;
GRANT SELECT,INSERT ON studio.brands TO studio_api;

DO $body$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['clients','client_members','staff_client_members','client_invitations','brands',
    'quote_revisions','policy_acceptances','tracking_grants','tracking_sessions','download_tickets']
  LOOP
    EXECUTE format('ALTER TABLE studio.%I ENABLE ROW LEVEL SECURITY',t);
    EXECUTE format('ALTER TABLE studio.%I FORCE ROW LEVEL SECURITY',t);
  END LOOP;
  -- Only the non-login function owner can use these narrow, nonrecursive read policies.
  FOREACH t IN ARRAY ARRAY['clients','client_members','staff_client_members','client_invitations','projects',
    'project_members','orders','order_items','payment_obligations','brief_submissions','upload_sessions',
    'tracking_grants','tracking_sessions','download_tickets','brands']
  LOOP
    EXECUTE format('CREATE POLICY policy_lookup ON studio.%I FOR SELECT TO studio_policy USING (true)',t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['clients','client_members','client_invitations','staff_client_members']
  LOOP
    EXECUTE format('CREATE POLICY policy_write ON studio.%I TO studio_policy USING (true) WITH CHECK (true)',t);
  END LOOP;
END
$body$;

CREATE OR REPLACE FUNCTION studio.actor_role() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
  SELECT u.role FROM studio.users u JOIN studio.sessions s ON s.user_id=u.id
  WHERE u.id=studio.actor_id() AND NOT u.disabled
    AND s.id::text=nullif(current_setting('studio.session_id',true),'')
    AND s.revoked_at IS NULL AND s.expires_at>now()
    AND s.last_seen_at>now()-CASE WHEN u.role='customer' THEN interval '7 days' ELSE interval '30 minutes' END
    AND s.project_id IS NOT DISTINCT FROM studio.scoped_project()
    AND s.session_purpose IS DISTINCT FROM 'recovery'
    AND (u.role='customer' OR (s.mfa AND current_setting('studio.mfa',true)='true'))
$body$;

CREATE OR REPLACE FUNCTION studio.is_staff() RETURNS boolean LANGUAGE sql STABLE SET search_path=pg_catalog,studio AS $body$
  SELECT studio.scoped_project() IS NULL AND current_setting('studio.mfa',true)='true'
    AND studio.actor_role() IN ('owner','manager','creative','finance','support')
$body$;

CREATE FUNCTION studio.tenant_matches(cid uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path=pg_catalog,studio AS $body$
  SELECT nullif(current_setting('studio.organization_id',true),'') IS NULL
    OR cid::text=current_setting('studio.organization_id',true)
$body$;
CREATE FUNCTION studio.org_role(cid uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
  SELECT m.role FROM studio.client_members m
   WHERE m.client_id=cid AND m.user_id=studio.actor_id() AND m.revoked_at IS NULL
     AND studio.scoped_project() IS NULL AND studio.actor_role()='customer' AND studio.tenant_matches(cid)
$body$;
CREATE FUNCTION studio.staff_in_org(cid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
  SELECT studio.is_staff() AND studio.actor_role() IN ('owner','manager','finance') AND studio.tenant_matches(cid) AND EXISTS (
    SELECT 1 FROM studio.staff_client_members m WHERE m.client_id=cid
      AND m.user_id=studio.actor_id() AND m.revoked_at IS NULL)
$body$;
CREATE OR REPLACE FUNCTION studio.is_client_member(cid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
  SELECT studio.org_role(cid) IS NOT NULL
$body$;
CREATE OR REPLACE FUNCTION studio.can_client(cid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
  SELECT coalesce(studio.org_role(cid) IN ('buyer','billing'),false)
    OR (studio.staff_in_org(cid) AND studio.actor_role() IN ('owner','manager','finance'))
$body$;

CREATE FUNCTION studio.project_permission(pid uuid,cid uuid,item uuid,permission text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
  SELECT studio.tenant_matches(cid) AND CASE
    WHEN studio.scoped_project() IS NOT NULL THEN pid=studio.scoped_project() AND (
      (session_user='studio_worker' AND permission IN ('read','edit') AND current_setting('studio.system',true)='media_job')
      OR (session_user='studio_api' AND (
        (current_setting('studio.system',true)='tracking_summary' AND permission='read')
        OR (current_setting('studio.system',true)='upload_body' AND permission IN ('read','edit'))
        OR (studio.actor_role()='customer' AND permission='read')
      )))
    WHEN studio.actor_role() IN ('owner','manager') THEN studio.staff_in_org(cid) AND permission IN ('read','edit','manage')
    WHEN studio.actor_role()='creative' THEN permission IN ('read','edit') AND EXISTS (
      SELECT 1 FROM studio.project_members m WHERE m.project_id=pid AND m.user_id=studio.actor_id()
        AND m.revoked_at IS NULL AND m.role='creative')
    WHEN studio.actor_role()='customer' AND studio.org_role(cid) NOT IN ('billing') THEN
      (permission IN ('read','edit','approve') AND studio.org_role(cid)='buyer' AND
        EXISTS (SELECT 1 FROM studio.clients c WHERE c.id=cid AND c.project_visibility='organization'))
      OR ((permission='read' OR (permission IN ('edit','approve') AND studio.org_role(cid)='buyer'))
        AND EXISTS (SELECT 1 FROM studio.order_items i JOIN studio.orders o ON o.id=i.order_id
          WHERE i.id=item AND o.client_id=cid AND o.buyer_id=studio.actor_id()))
      OR EXISTS (SELECT 1 FROM studio.project_members m WHERE m.project_id=pid AND m.user_id=studio.actor_id()
        AND m.revoked_at IS NULL AND (
          (permission='read' AND m.role IN ('editor','approver','viewer')) OR
          (permission='edit' AND m.role='editor' AND studio.org_role(cid) IN ('buyer','editor')) OR
          (permission='approve' AND m.role='approver' AND studio.org_role(cid) IN ('buyer','approver'))
        ))
    ELSE false END
$body$;

CREATE FUNCTION studio.project_access(pid uuid,permission text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
  SELECT EXISTS (SELECT 1 FROM studio.projects p WHERE p.id=pid
    AND studio.project_permission(p.id,p.client_id,p.order_item_id,permission))
$body$;
CREATE OR REPLACE FUNCTION studio.can_project(pid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
  SELECT studio.project_access(pid,'read')
$body$;
CREATE OR REPLACE FUNCTION studio.can_approve_project(pid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
  SELECT studio.project_access(pid,'approve')
$body$;

CREATE FUNCTION studio.buyer_order_item(cid uuid,item uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
  SELECT studio.org_role(cid)='buyer' AND EXISTS (
    SELECT 1 FROM studio.order_items i JOIN studio.orders o ON o.id=i.order_id
     WHERE i.id=item AND o.client_id=cid AND o.buyer_id=studio.actor_id())
$body$;

DROP POLICY project_scope ON studio.projects;
CREATE POLICY project_read ON studio.projects FOR SELECT TO studio_api,studio_worker
  USING (studio.project_permission(id,client_id,order_item_id,'read'));
CREATE POLICY project_create ON studio.projects FOR INSERT TO studio_api
  WITH CHECK (studio.buyer_order_item(client_id,order_item_id));
CREATE POLICY project_modify ON studio.projects FOR UPDATE TO studio_api
  USING (studio.project_permission(id,client_id,order_item_id,'edit') OR studio.can_approve_project(id))
  WITH CHECK (studio.project_permission(id,client_id,order_item_id,'edit') OR studio.can_approve_project(id));

CREATE POLICY client_read ON studio.clients FOR SELECT TO studio_api
  USING (studio.is_client_member(id) OR studio.staff_in_org(id));
CREATE POLICY member_read ON studio.client_members FOR SELECT TO studio_api
  USING ((user_id=studio.actor_id() AND studio.is_client_member(client_id))
    OR studio.org_role(client_id)='buyer' OR studio.staff_in_org(client_id));
ALTER TABLE studio.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio.invitations FORCE ROW LEVEL SECURITY;
CREATE POLICY staff_invite_owner ON studio.invitations TO studio_api
  USING (kind='staff' AND studio.actor_role()='owner')
  WITH CHECK (kind='staff' AND client_id IS NULL AND project_id IS NULL
    AND studio.actor_role()='owner' AND invited_by=studio.actor_id());
CREATE POLICY staff_invite_recipient ON studio.invitations TO studio_api
  USING (kind='staff' AND studio.actor_role()='customer' AND current_setting('studio.mfa',true)='true'
    AND EXISTS (SELECT 1 FROM studio.users u JOIN studio.sessions s ON s.user_id=u.id
      WHERE u.id=studio.actor_id() AND u.email=invitations.email AND s.mfa
        AND s.id::text=current_setting('studio.session_id',true)))
  WITH CHECK (kind='staff' AND client_id IS NULL AND project_id IS NULL
    AND studio.actor_role()='customer'
    AND EXISTS (SELECT 1 FROM studio.users u JOIN studio.sessions s ON s.user_id=u.id
      WHERE u.id=studio.actor_id() AND u.email=invitations.email AND s.mfa
        AND s.id::text=current_setting('studio.session_id',true)));

CREATE POLICY staff_membership_read ON studio.staff_client_members FOR SELECT TO studio_api
  USING (user_id=studio.actor_id() AND studio.staff_in_org(client_id));
CREATE POLICY brand_read ON studio.brands FOR SELECT TO studio_api
  USING (studio.is_client_member(client_id) OR studio.staff_in_org(client_id));
CREATE POLICY brand_create ON studio.brands FOR INSERT TO studio_api WITH CHECK (studio.org_role(client_id)='buyer');
CREATE POLICY quote_revision_scope ON studio.quote_revisions TO studio_api
  USING (EXISTS(SELECT 1 FROM studio.quotes q WHERE q.id=quote_id
    AND (studio.staff_in_org(q.client_id) OR sent_at IS NOT NULL)))
  WITH CHECK (EXISTS(SELECT 1 FROM studio.quotes q WHERE q.id=quote_id
    AND studio.staff_in_org(q.client_id) AND studio.is_manager()));
CREATE POLICY policy_acceptance_scope ON studio.policy_acceptances TO studio_api
  USING (EXISTS(SELECT 1 FROM studio.orders o WHERE o.id=order_id))
  WITH CHECK (user_id=studio.actor_id() AND EXISTS(SELECT 1 FROM studio.orders o
    WHERE o.id=order_id AND studio.org_role(o.client_id)='buyer'));

DROP POLICY project_scope ON studio.project_members;
CREATE POLICY project_member_read ON studio.project_members FOR SELECT TO studio_api USING (studio.can_project(project_id));
CREATE POLICY project_member_manage ON studio.project_members TO studio_api
  USING (studio.project_access(project_id,'manage')) WITH CHECK (studio.project_access(project_id,'manage'));

CREATE FUNCTION studio.assignment_valid() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
BEGIN
  IF NEW.revoked_at IS NULL AND NOT EXISTS (
    SELECT 1 FROM studio.users u JOIN studio.projects p ON p.id=NEW.project_id
      LEFT JOIN studio.client_members m ON m.client_id=p.client_id AND m.user_id=u.id
    WHERE u.id=NEW.user_id AND NOT u.disabled AND (
      (u.role='creative' AND NEW.role='creative') OR
      (u.role='customer' AND m.revoked_at IS NULL AND (
        (NEW.role='viewer' AND m.role IN ('buyer','editor','approver','viewer')) OR
        (NEW.role='editor' AND m.role IN ('buyer','editor')) OR
        (NEW.role='approver' AND m.role IN ('buyer','approver'))
      ))
    )
  ) THEN RAISE EXCEPTION 'Project assignment unavailable' USING ERRCODE='42501'; END IF;
  RETURN NEW;
END
$body$;
CREATE TRIGGER project_assignment_valid BEFORE INSERT OR UPDATE ON studio.project_members
  FOR EACH ROW EXECUTE FUNCTION studio.assignment_valid();

DROP TRIGGER project_owner_immutable ON studio.projects;
CREATE TRIGGER project_owner_immutable BEFORE UPDATE ON studio.projects FOR EACH ROW
  EXECUTE FUNCTION studio.guard_immutable('status,prior_status,eta_at,revision,active_scope_id,updated_at,title,brand_id');

CREATE POLICY tracking_grant_manage ON studio.tracking_grants TO studio_api
  USING (studio.project_access(project_id,'manage') OR studio.project_access(project_id,'edit'))
  WITH CHECK (studio.project_access(project_id,'manage') OR studio.project_access(project_id,'edit'));
CREATE POLICY tracking_session_create ON studio.tracking_sessions FOR INSERT TO studio_api
  WITH CHECK (current_setting('studio.system',true)='tracking_summary');
CREATE POLICY ticket_issue ON studio.download_tickets FOR INSERT TO studio_api WITH CHECK (
  session_id::text=current_setting('studio.session_id',true)
  AND EXISTS (SELECT 1 FROM studio.assets a WHERE a.id=asset_id AND studio.can_project(a.project_id))
);
CREATE FUNCTION studio.find_download(proof text) RETURNS SETOF studio.download_tickets
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
  SELECT * FROM studio.download_tickets WHERE token_digest=proof AND expires_at>now()
$body$;
CREATE FUNCTION studio.find_tracking_grant(proof text) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
  SELECT id FROM studio.tracking_grants WHERE code_digest=proof AND expires_at>now() AND revoked_at IS NULL
$body$;
CREATE FUNCTION studio.tracking_grant_active(gid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
  SELECT EXISTS(SELECT 1 FROM studio.tracking_grants WHERE id=gid AND expires_at>now() AND revoked_at IS NULL)
$body$;
CREATE FUNCTION studio.find_tracking_session(proof text) RETURNS TABLE(id uuid,grant_id uuid,project_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
  SELECT s.id,g.id,g.project_id FROM studio.tracking_sessions s JOIN studio.tracking_grants g ON g.id=s.grant_id
  WHERE s.token_digest=proof AND s.expires_at>now() AND g.expires_at>now() AND g.revoked_at IS NULL
$body$;

REVOKE ALL ON TABLE public.studio_migrations FROM PUBLIC;

-- Fixed function ownership, explicit grants and Data API denial.
DO $body$
DECLARE fn text; role_name text; target_schema text;
BEGIN
  FOREACH fn IN ARRAY ARRAY['org_role(uuid)','staff_in_org(uuid)','project_permission(uuid,uuid,uuid,text)',
    'project_access(uuid,text)','buyer_order_item(uuid,uuid)','assignment_valid()','find_download(text)',
    'find_tracking_grant(text)','tracking_grant_active(uuid)','find_tracking_session(text)']
  LOOP
    EXECUTE format('ALTER FUNCTION studio.%s OWNER TO studio_policy',fn);
    EXECUTE format('REVOKE ALL ON FUNCTION studio.%s FROM PUBLIC',fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION studio.%s TO studio_api,studio_worker',fn);
  END LOOP;
  FOREACH role_name IN ARRAY ARRAY['anon','authenticated','service_role','authenticator'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=role_name) THEN
      EXECUTE format('REVOKE ALL ON TABLE public.studio_migrations FROM %I',role_name);
    END IF;
  END LOOP;
  FOREACH target_schema IN ARRAY ARRAY['studio','dofida'] LOOP
    IF to_regnamespace(target_schema) IS NULL THEN CONTINUE; END IF;
    FOREACH role_name IN ARRAY ARRAY['PUBLIC','anon','authenticated','service_role','authenticator'] LOOP
      IF role_name <> 'PUBLIC' AND NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname=role_name) THEN CONTINUE; END IF;
      EXECUTE format('REVOKE ALL ON SCHEMA %I FROM %s',target_schema, CASE WHEN role_name='PUBLIC' THEN 'PUBLIC' ELSE quote_ident(role_name) END);
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA %I FROM %s',target_schema, CASE WHEN role_name='PUBLIC' THEN 'PUBLIC' ELSE quote_ident(role_name) END);
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA %I FROM %s',target_schema, CASE WHEN role_name='PUBLIC' THEN 'PUBLIC' ELSE quote_ident(role_name) END);
      EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA %I FROM %s',target_schema, CASE WHEN role_name='PUBLIC' THEN 'PUBLIC' ELSE quote_ident(role_name) END);
    END LOOP;
  END LOOP;
END
$body$;
GRANT EXECUTE ON FUNCTION studio.tenant_matches(uuid) TO studio_api,studio_worker,studio_policy;

-- Separate read visibility from mutations for project rows and their children.
DO $body$
DECLARE t text; write_check text;
BEGIN
  FOREACH t IN ARRAY ARRAY['scope_revisions','project_change_orders','milestones','deliverables',
    'milestone_deliverables','brief_submissions','assets','upload_sessions','asset_variants','brief_assets',
    'version_assets','review_threads','review_comments','approvals','revision_entitlements','revision_requests',
    'delivery_releases','delivery_items']
  LOOP
    EXECUTE format('DROP POLICY project_scope ON studio.%I',t);
    EXECUTE format('CREATE POLICY project_select ON studio.%I FOR SELECT TO studio_api,studio_worker USING (studio.can_project(project_id))',t);
    write_check := CASE
      WHEN t='approvals' THEN 'studio.can_approve_project(project_id) AND actor_id=studio.actor_id()'
      WHEN t IN ('deliverables','delivery_releases') THEN '(studio.project_access(project_id,''edit'') OR studio.can_approve_project(project_id))'
      ELSE 'studio.project_access(project_id,''edit'')' END;
    EXECUTE format('CREATE POLICY project_write ON studio.%I TO studio_api,studio_worker USING (%s) WITH CHECK (%s)',t,write_check,write_check);
  END LOOP;
END
$body$;

DROP POLICY client_scope ON studio.checkout_intents;
CREATE POLICY checkout_own ON studio.checkout_intents TO studio_api
  USING (studio.org_role(client_id)='buyer' AND user_id=studio.actor_id())
  WITH CHECK (studio.org_role(client_id)='buyer' AND user_id=studio.actor_id());

DROP POLICY client_scope ON studio.quotes;
CREATE POLICY quote_read ON studio.quotes FOR SELECT TO studio_api USING (
  (studio.staff_in_org(client_id) AND studio.is_manager())
  OR (studio.org_role(client_id)='buyer' AND status IN ('sent','accepted')));
CREATE POLICY quote_create ON studio.quotes FOR INSERT TO studio_api
  WITH CHECK (studio.staff_in_org(client_id) AND studio.is_manager());
CREATE POLICY quote_change ON studio.quotes FOR UPDATE TO studio_api USING (
  (studio.staff_in_org(client_id) AND studio.is_manager()) OR (studio.org_role(client_id)='buyer' AND status='sent')
) WITH CHECK (
  (studio.staff_in_org(client_id) AND studio.is_manager()) OR (studio.org_role(client_id)='buyer' AND status='accepted')
);

DROP POLICY client_scope ON studio.orders;
CREATE POLICY order_read ON studio.orders FOR SELECT TO studio_api,studio_worker USING (
  studio.is_billing() OR studio.org_role(client_id) IN ('buyer','billing')
  OR (studio.staff_in_org(client_id) AND studio.actor_role() IN ('owner','finance')));
CREATE POLICY order_write ON studio.orders TO studio_api,studio_worker
  USING (studio.is_billing() OR studio.org_role(client_id)='buyer')
  WITH CHECK (studio.is_billing() OR (studio.org_role(client_id)='buyer' AND buyer_id=studio.actor_id()));
REVOKE UPDATE, DELETE, TRUNCATE ON studio.policy_acceptances FROM studio_api;

CREATE OR REPLACE FUNCTION studio.is_billing() RETURNS boolean LANGUAGE sql STABLE
SET search_path=pg_catalog,studio AS $body$
  SELECT session_user IN ('studio_api','studio_worker') AND studio.actor_id() IS NULL
    AND current_setting('studio.system',true)='billing'
$body$;
