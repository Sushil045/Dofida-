CREATE TABLE studio.manual_recurring_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES studio.clients(id),
  series_id uuid NOT NULL,
  replaces uuid UNIQUE,
  title text NOT NULL CHECK(length(title) BETWEEN 1 AND 160),
  currency text NOT NULL CHECK(currency ~ '^[A-Z]{3}$'),
  total_minor bigint NOT NULL CHECK(total_minor>0),
  units integer NOT NULL CHECK(units BETWEEN 1 AND 1000),
  max_active integer NOT NULL CHECK(max_active BETWEEN 1 AND 1000),
  included_revisions integer NOT NULL CHECK(included_revisions BETWEEN 0 AND 100),
  terms text NOT NULL CHECK(length(terms) BETWEEN 5 AND 4000),
  accepted_by uuid REFERENCES studio.users(id),
  accepted_at timestamptz,
  cancel_at date,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(client_id,id),
  UNIQUE(client_id,series_id,id),
  FOREIGN KEY(client_id,replaces) REFERENCES studio.manual_recurring_plans(client_id,id)
);
CREATE TABLE studio.manual_recurring_cycles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL,
  plan_id uuid NOT NULL,
  series_id uuid NOT NULL,
  order_id uuid NOT NULL UNIQUE REFERENCES studio.orders(id),
  starts_on date NOT NULL CHECK(EXTRACT(DAY FROM starts_on)=1),
  UNIQUE(series_id,starts_on),
  FOREIGN KEY(client_id,series_id,plan_id) REFERENCES studio.manual_recurring_plans(client_id,series_id,id)
);
ALTER TABLE studio.manual_recurring_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio.manual_recurring_plans FORCE ROW LEVEL SECURITY;
CREATE POLICY manual_plan_read ON studio.manual_recurring_plans FOR SELECT TO studio_api USING (
  studio.scoped_project() IS NULL AND (studio.org_role(client_id)='buyer' OR studio.staff_in_org(client_id))
);
CREATE POLICY manual_plan_write ON studio.manual_recurring_plans FOR INSERT TO studio_api WITH CHECK (
  studio.staff_in_org(client_id) AND studio.actor_role()='owner'
);
CREATE POLICY manual_plan_cancel ON studio.manual_recurring_plans FOR UPDATE TO studio_api USING (
  studio.scoped_project() IS NULL AND studio.org_role(client_id)='buyer'
);
CREATE TRIGGER manual_plan_snapshot_immutable BEFORE UPDATE ON studio.manual_recurring_plans
FOR EACH ROW EXECUTE FUNCTION studio.guard_immutable('cancel_at,accepted_at,accepted_by');
CREATE FUNCTION studio.guard_manual_plan_decisions() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,studio AS $$
BEGIN
  IF (NEW.accepted_at, NEW.accepted_by) IS DISTINCT FROM (OLD.accepted_at, OLD.accepted_by)
     AND (OLD.accepted_at IS NOT NULL OR NEW.accepted_at IS DISTINCT FROM now()
          OR NEW.accepted_by IS DISTINCT FROM studio.actor_id()) THEN
    RAISE EXCEPTION 'Plan acceptance is immutable' USING ERRCODE='23514';
  END IF;
  IF NEW.cancel_at IS DISTINCT FROM OLD.cancel_at
     AND (OLD.cancel_at IS NOT NULL OR OLD.accepted_at IS NULL OR NEW.cancel_at IS DISTINCT FROM
       (date_trunc('month',now() AT TIME ZONE 'UTC') + interval '1 month')::date) THEN
    RAISE EXCEPTION 'Plan cancellation timing is immutable' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER manual_plan_decisions_guard BEFORE UPDATE ON studio.manual_recurring_plans
FOR EACH ROW EXECUTE FUNCTION studio.guard_manual_plan_decisions();
GRANT SELECT,INSERT ON studio.manual_recurring_plans TO studio_api;
GRANT UPDATE(cancel_at,accepted_at,accepted_by) ON studio.manual_recurring_plans TO studio_api;

ALTER TABLE studio.manual_recurring_cycles ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio.manual_recurring_cycles FORCE ROW LEVEL SECURITY;
CREATE POLICY manual_cycle_read ON studio.manual_recurring_cycles FOR SELECT TO studio_api USING (
  studio.scoped_project() IS NULL AND (studio.org_role(client_id)='buyer' OR studio.staff_in_org(client_id))
);
CREATE POLICY manual_cycle_write ON studio.manual_recurring_cycles FOR INSERT TO studio_api WITH CHECK (
  studio.staff_in_org(client_id) AND studio.actor_role()='owner'
  AND EXISTS (SELECT 1 FROM studio.orders o WHERE o.id=order_id AND o.client_id=manual_recurring_cycles.client_id)
);
GRANT SELECT,INSERT ON studio.manual_recurring_cycles TO studio_api;
