ALTER TABLE studio.payment_obligations
  ADD COLUMN kind text NOT NULL DEFAULT 'full'
    CHECK (kind IN ('full', 'deposit', 'final'));
CREATE UNIQUE INDEX payment_obligation_per_stage ON studio.payment_obligations(order_id,kind);

CREATE TRIGGER obligation_snapshot_immutable BEFORE UPDATE ON studio.payment_obligations
FOR EACH ROW EXECUTE FUNCTION studio.guard_immutable('captured_minor,status');

CREATE OR REPLACE FUNCTION studio.project_production_funding(pid uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
  SELECT CASE
    WHEN o.status='cancelled' THEN 'cancelled'
    WHEN schedule.total IS DISTINCT FROM o.total_minor OR NOT schedule.valid THEN 'awaiting_setup'
    WHEN o.total_minor=0 THEN 'not_required'
    WHEN verified.amount>=schedule.production_due THEN 'verified'
    ELSE 'awaiting_verification'
  END
  FROM studio.projects p
  JOIN studio.order_items i ON i.id=p.order_item_id
  JOIN studio.orders o ON o.id=i.order_id AND o.client_id=p.client_id
  CROSS JOIN LATERAL (
    SELECT sum(amount_minor) AS total,
      (count(*)=1 AND count(*) FILTER (WHERE kind='full')=1)
        OR (count(*)=2 AND count(*) FILTER (WHERE kind='deposit')=1 AND count(*) FILTER (WHERE kind='final')=1) AS valid,
      sum(amount_minor) FILTER (WHERE kind IN ('full','deposit')) AS production_due
    FROM studio.payment_obligations WHERE order_id=o.id
  ) schedule
  CROSS JOIN LATERAL (
    SELECT coalesce(sum(greatest(least(al.amount_minor,c.allocated_minor)-c.refunded_minor,0)),0) AS amount
    FROM studio.payment_obligations ob
    JOIN studio.capture_allocations al ON al.obligation_id=ob.id
    JOIN studio.payment_captures c ON c.id=al.capture_id AND c.currency=o.currency
    JOIN studio.payment_attempts a ON a.id=c.attempt_id AND a.obligation_id=ob.id AND a.status='captured'
    WHERE ob.order_id=o.id AND ob.kind IN ('full','deposit') AND NOT EXISTS (
      SELECT 1 FROM studio.refunds r WHERE r.capture_id=c.id AND r.status IN ('pending','unknown')
    )
  ) verified
  WHERE p.id=pid AND studio.scoped_project() IS NULL AND studio.can_project(p.id)
$body$;

CREATE OR REPLACE FUNCTION studio.project_ready(pid uuid)
RETURNS TABLE(brief_ready boolean,paid boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $$
  SELECT b.completed_at IS NOT NULL, ord.status='confirmed' AND
    (SELECT sum(o.amount_minor)=ord.total_minor AND bool_and(
       o.status='satisfied' AND (o.kind='full' OR o.amount_minor<=(
         SELECT coalesce(sum(greatest(least(al.amount_minor,c.allocated_minor)-c.refunded_minor,0)),0)
         FROM studio.capture_allocations al
         JOIN studio.payment_captures c ON c.id=al.capture_id AND c.currency=ord.currency
         JOIN studio.payment_attempts a ON a.id=c.attempt_id AND a.obligation_id=o.id AND a.status='captured'
         WHERE al.obligation_id=o.id AND NOT EXISTS (
           SELECT 1 FROM studio.refunds r WHERE r.capture_id=c.id AND r.status IN ('pending','unknown')
         )
       )))
     FROM studio.payment_obligations o WHERE o.order_id=ord.id) IS TRUE
  FROM studio.projects p
  JOIN studio.order_items i ON i.id=p.order_item_id
  JOIN studio.orders ord ON ord.id=i.order_id
  LEFT JOIN studio.brief_submissions b ON b.project_id=p.id
  WHERE p.id=pid AND studio.can_project(pid)
$$;
