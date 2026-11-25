CREATE OR REPLACE FUNCTION studio.project_ready(pid uuid)
RETURNS TABLE(brief_ready boolean, paid boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
  SELECT b.completed_at IS NOT NULL, ord.status='confirmed' AND (
    SELECT sum(o.amount_minor)=ord.total_minor
      AND (
        (count(*)=1 AND count(*) FILTER (WHERE o.kind='full')=1)
        OR (count(*)=2 AND count(*) FILTER (WHERE o.kind='deposit')=1
            AND count(*) FILTER (WHERE o.kind='final')=1)
      )
      AND bool_and(o.status='satisfied' AND o.amount_minor<=(
        SELECT coalesce(sum(greatest(least(al.amount_minor,c.allocated_minor)-c.refunded_minor,0)),0)
        FROM studio.capture_allocations al
        JOIN studio.payment_captures c ON c.id=al.capture_id AND c.currency=ord.currency
        JOIN studio.payment_attempts a ON a.id=c.attempt_id AND a.obligation_id=o.id AND a.status='captured'
        WHERE al.obligation_id=o.id AND NOT EXISTS (
          SELECT 1 FROM studio.refunds r WHERE r.capture_id=c.id AND r.status IN ('pending','unknown')
        )
      ))
    FROM studio.payment_obligations o WHERE o.order_id=ord.id
  ) IS TRUE
  FROM studio.projects p
  JOIN studio.order_items i ON i.id=p.order_item_id
  JOIN studio.orders ord ON ord.id=i.order_id AND ord.client_id=p.client_id
  LEFT JOIN studio.brief_submissions b ON b.project_id=p.id
  WHERE p.id=pid AND studio.can_project(p.id)
$body$;
