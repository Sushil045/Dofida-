-- Run once per database as the project administrator. Add login credentials
-- out of band. The migration login is the schema owner; runtime roles cannot
-- inherit it or the legacy studio policy owner.
DO $roles$
DECLARE
  role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['dofida_migrator', 'dofida_api', 'dofida_worker'] LOOP
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format('CREATE ROLE %I NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS', role_name);
    END IF;
    IF EXISTS (
      SELECT FROM pg_roles
      WHERE (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb OR rolreplication)
        AND pg_has_role(role_name, oid, 'MEMBER')
    ) THEN
      RAISE EXCEPTION 'Dofida role % has elevated privileges', role_name;
    END IF;
  END LOOP;
  IF pg_has_role('dofida_api', 'dofida_migrator', 'MEMBER')
     OR pg_has_role('dofida_worker', 'dofida_migrator', 'MEMBER')
     OR pg_has_role('dofida_api', 'dofida_worker', 'MEMBER')
     OR pg_has_role('dofida_worker', 'dofida_api', 'MEMBER') THEN
    RAISE EXCEPTION 'Dofida owner, API and worker roles must be separate';
  END IF;
END
$roles$;

CREATE SCHEMA IF NOT EXISTS dofida AUTHORIZATION dofida_migrator;
REVOKE ALL ON SCHEMA dofida FROM PUBLIC, dofida_api, dofida_worker;
ALTER DEFAULT PRIVILEGES FOR ROLE dofida_migrator
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

-- Permit the owning migration to reference auth.users.id if the provider
-- schema exists. This grants no read/write access to provider tables.
DO $auth$
BEGIN
  IF to_regclass('auth.users') IS NOT NULL THEN
    GRANT USAGE ON SCHEMA auth TO dofida_migrator;
    GRANT REFERENCES (id) ON TABLE auth.users TO dofida_migrator;
  END IF;
END
$auth$;
