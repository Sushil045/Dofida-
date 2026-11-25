-- Operations-only one-time promotion of an already linked and MFA-verified identity.
CREATE FUNCTION studio.bootstrap_initial_owner(subject uuid) RETURNS uuid
LANGUAGE plpgsql SET search_path=pg_catalog,studio AS $body$
DECLARE promoted uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(9824108);
  IF EXISTS(SELECT 1 FROM studio.users WHERE role='owner') THEN RETURN NULL; END IF;
  UPDATE studio.users u SET role='owner'
    WHERE u.supabase_subject=subject AND u.role='customer' AND NOT u.disabled
      AND EXISTS (SELECT 1 FROM studio.auth_totp_history h WHERE h.subject=u.supabase_subject)
    RETURNING u.id INTO promoted;
  IF promoted IS NULL THEN RETURN NULL; END IF;
  UPDATE studio.sessions SET revoked_at=now() WHERE user_id=promoted AND revoked_at IS NULL;
  INSERT INTO studio.audit_events(action,target_id,summary)
    VALUES('admin.initial_owner_bootstrapped',promoted,jsonb_build_object('databaseRole',session_user));
  RETURN promoted;
END
$body$;
REVOKE ALL ON FUNCTION studio.bootstrap_initial_owner(uuid) FROM PUBLIC,studio_api,studio_worker,studio_policy;

CREATE FUNCTION studio.bootstrap_organization(label text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
DECLARE cid uuid;
BEGIN
  IF studio.actor_role() IS DISTINCT FROM 'customer' OR studio.scoped_project() IS NOT NULL
      OR length(btrim(label)) NOT BETWEEN 1 AND 120 THEN RETURN NULL; END IF;
  INSERT INTO studio.clients(name) VALUES(btrim(label)) RETURNING id INTO cid;
  INSERT INTO studio.client_members(client_id,user_id,role) VALUES(cid,studio.actor_id(),'buyer');
  INSERT INTO studio.audit_events(actor_id,action,target_id)
    VALUES(studio.actor_id(),'organization.created',cid);
  RETURN cid;
END
$body$;

CREATE FUNCTION studio.set_project_visibility(cid uuid, setting text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
BEGIN
  IF studio.org_role(cid) IS DISTINCT FROM 'buyer' OR setting NOT IN ('assigned','organization') THEN RETURN false; END IF;
  UPDATE studio.clients SET project_visibility=setting WHERE id=cid;
  INSERT INTO studio.audit_events(actor_id,action,target_id,summary)
    VALUES(studio.actor_id(),'organization.visibility_changed',cid,jsonb_build_object('visibility',setting));
  RETURN true;
END
$body$;

CREATE FUNCTION studio.issue_client_invite(cid uuid, address text, invited_role text, proof text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
DECLARE invitation uuid;
BEGIN
  IF studio.org_role(cid) IS DISTINCT FROM 'buyer' THEN RETURN NULL; END IF;
  INSERT INTO studio.client_invitations(client_id,email,role,token_digest,expires_at)
    VALUES(cid,lower(address),invited_role,proof,now()+interval '7 days') RETURNING id INTO invitation;
  INSERT INTO studio.audit_events(actor_id,action,target_id,summary)
    VALUES(studio.actor_id(),'organization.invited',cid,jsonb_build_object('invitationId',invitation,'role',invited_role));
  RETURN invitation;
END
$body$;

CREATE FUNCTION studio.accept_client_invite(proof text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
DECLARE invitation studio.client_invitations;
BEGIN
  IF studio.actor_role() IS DISTINCT FROM 'customer' OR studio.scoped_project() IS NOT NULL THEN RETURN NULL; END IF;
  SELECT i.* INTO invitation FROM studio.client_invitations i JOIN studio.users u ON u.email=i.email
    WHERE u.id=studio.actor_id() AND i.token_digest=proof AND i.accepted_at IS NULL AND i.expires_at>now()
    FOR UPDATE OF i;
  IF NOT FOUND THEN RETURN NULL; END IF;
  -- Active members keep their role. Revoked members require a separate reviewed reinstatement.
  INSERT INTO studio.client_members(client_id,user_id,role) VALUES(invitation.client_id,studio.actor_id(),invitation.role)
    ON CONFLICT(client_id,user_id) DO NOTHING;
  IF NOT FOUND AND NOT EXISTS (
    SELECT 1 FROM studio.client_members WHERE client_id=invitation.client_id AND user_id=studio.actor_id() AND revoked_at IS NULL
  ) THEN RETURN NULL; END IF;
  UPDATE studio.client_invitations SET accepted_at=now() WHERE id=invitation.id;
  INSERT INTO studio.audit_events(actor_id,action,target_id,summary)
    VALUES(studio.actor_id(),'organization.invitation_accepted',invitation.client_id,jsonb_build_object('invitationId',invitation.id));
  RETURN invitation.client_id;
END
$body$;

CREATE FUNCTION studio.revoke_client_member(cid uuid, member uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
BEGIN
  IF studio.org_role(cid) IS DISTINCT FROM 'buyer' THEN RETURN false; END IF;
  UPDATE studio.client_members SET revoked_at=now()
    WHERE client_id=cid AND user_id=member AND role<>'buyer' AND revoked_at IS NULL;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO studio.audit_events(actor_id,action,target_id,summary)
    VALUES(studio.actor_id(),'organization.member_revoked',cid,jsonb_build_object('userId',member));
  RETURN true;
END
$body$;

CREATE TABLE studio.support_access (
  client_id uuid NOT NULL REFERENCES studio.clients(id),
  user_id uuid NOT NULL REFERENCES studio.users(id),
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (client_id,user_id)
);
ALTER TABLE studio.support_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio.support_access FORCE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE ON studio.support_access TO studio_policy;
CREATE POLICY support_policy ON studio.support_access TO studio_policy USING (true) WITH CHECK (true);

CREATE FUNCTION studio.recent_staff_mfa() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
  SELECT coalesce(studio.is_staff(),false) AND EXISTS (
    SELECT 1 FROM studio.sessions WHERE id::text=current_setting('studio.session_id',true)
      AND user_id=studio.actor_id()
      AND (CASE WHEN provider_session_id IS NULL THEN created_at ELSE provider_mfa_at END)
          BETWEEN now()-interval '10 minutes' AND now()
  )
$body$;

CREATE FUNCTION studio.recent_admin() RETURNS boolean
LANGUAGE sql STABLE SET search_path=pg_catalog,studio AS $body$
  SELECT studio.recent_staff_mfa() AND coalesce(studio.actor_role()='owner',false)
$body$;

CREATE FUNCTION studio.inspect_organization(cid uuid, purpose text)
RETURNS TABLE(id uuid,name text,project_visibility text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
BEGIN
  IF NOT studio.recent_staff_mfa() OR length(btrim(purpose)) NOT BETWEEN 10 AND 500 OR NOT (
      studio.actor_role()='owner' OR (studio.actor_role()='support' AND EXISTS (
        SELECT 1 FROM studio.support_access WHERE client_id=cid AND user_id=studio.actor_id() AND expires_at>now()
      ))) THEN RETURN; END IF;
  INSERT INTO studio.audit_events(actor_id,action,target_id,summary)
    SELECT studio.actor_id(),CASE WHEN studio.actor_role()='support' THEN 'support.organization_inspected'
      ELSE 'admin.organization_inspected' END,c.id,jsonb_build_object('purpose',btrim(purpose))
    FROM studio.clients c WHERE c.id=cid;
  RETURN QUERY SELECT c.id,c.name,c.project_visibility FROM studio.clients c WHERE c.id=cid;
END
$body$;

CREATE FUNCTION studio.set_staff_organization(cid uuid, member uuid, active boolean, purpose text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
BEGIN
  IF NOT coalesce(studio.recent_admin(),false) OR length(btrim(purpose)) NOT BETWEEN 10 AND 500
      OR NOT EXISTS (SELECT 1 FROM studio.clients WHERE id=cid)
      OR NOT EXISTS (SELECT 1 FROM studio.users WHERE id=member AND NOT disabled AND role IN ('owner','manager','finance'))
  THEN RETURN false; END IF;
  INSERT INTO studio.staff_client_members(client_id,user_id,revoked_at)
    VALUES(cid,member,CASE WHEN active THEN NULL ELSE now() END)
    ON CONFLICT(client_id,user_id) DO UPDATE SET revoked_at=EXCLUDED.revoked_at;
  INSERT INTO studio.audit_events(actor_id,action,target_id,summary)
    VALUES(studio.actor_id(),'admin.organization_staff_access',cid,
      jsonb_build_object('purpose',btrim(purpose),'userId',member,'active',active));
  RETURN true;
END
$body$;

CREATE FUNCTION studio.set_support_access(cid uuid, member uuid, minutes integer, purpose text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
BEGIN
  IF NOT studio.recent_admin() OR length(btrim(purpose)) NOT BETWEEN 10 AND 500
      OR minutes NOT BETWEEN 0 AND 60
      OR NOT EXISTS (SELECT 1 FROM studio.clients WHERE id=cid)
      OR NOT EXISTS (SELECT 1 FROM studio.users WHERE id=member AND NOT disabled AND role='support')
  THEN RETURN false; END IF;
  INSERT INTO studio.support_access(client_id,user_id,expires_at)
    VALUES(cid,member,now()+make_interval(mins=>minutes))
    ON CONFLICT(client_id,user_id) DO UPDATE SET expires_at=EXCLUDED.expires_at;
  INSERT INTO studio.audit_events(actor_id,action,target_id,summary)
    VALUES(studio.actor_id(),'admin.organization_support_access',cid,
      jsonb_build_object('purpose',btrim(purpose),'userId',member,'minutes',minutes));
  RETURN true;
END
$body$;

DO $body$
DECLARE fn text; role_name text;
BEGIN
  FOREACH fn IN ARRAY ARRAY['bootstrap_organization(text)','set_project_visibility(uuid,text)',
    'issue_client_invite(uuid,text,text,text)','accept_client_invite(text)','revoke_client_member(uuid,uuid)',
    'recent_admin()','recent_staff_mfa()','inspect_organization(uuid,text)','set_staff_organization(uuid,uuid,boolean,text)',
    'set_support_access(uuid,uuid,integer,text)']
  LOOP
    EXECUTE format('ALTER FUNCTION studio.%s OWNER TO studio_policy',fn);
    EXECUTE format('REVOKE ALL ON FUNCTION studio.%s FROM PUBLIC',fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION studio.%s TO studio_api',fn);
  END LOOP;
  FOREACH role_name IN ARRAY ARRAY['anon','authenticated','service_role','authenticator'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=role_name) THEN
      EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA studio FROM %I',role_name);
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA studio FROM %I',role_name);
    END IF;
  END LOOP;
END
$body$;
