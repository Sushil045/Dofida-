ALTER TABLE studio.payment_captures ADD COLUMN dispute_hold boolean NOT NULL DEFAULT false;

CREATE TABLE studio.razorpay_disputes (
  provider_dispute_id text PRIMARY KEY,
  provider_payment_id text NOT NULL,
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  status text NOT NULL CHECK (status IN ('open','under_review','action_required','won','lost','closed')),
  event_time bigint NOT NULL CHECK (event_time > 0)
);
CREATE INDEX razorpay_disputes_payment ON studio.razorpay_disputes(provider_payment_id);
ALTER TABLE studio.razorpay_disputes ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio.razorpay_disputes FORCE ROW LEVEL SECURITY;
CREATE POLICY payment_dispute_billing ON studio.razorpay_disputes TO studio_api,studio_worker
  USING (studio.is_billing()) WITH CHECK (studio.is_billing());
GRANT SELECT,INSERT,UPDATE ON studio.razorpay_disputes TO studio_api,studio_worker;
CREATE POLICY payment_dispute_capture_lookup ON studio.razorpay_disputes FOR SELECT TO studio_policy USING (true);
GRANT SELECT ON studio.razorpay_disputes TO studio_policy;

CREATE FUNCTION studio.apply_initial_dispute_hold() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
BEGIN
  IF NEW.provider = 'razorpay' THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('razorpay-capture:' || NEW.provider_payment_id, 0));
    NEW.dispute_hold := EXISTS (SELECT 1 FROM studio.razorpay_disputes d
      WHERE d.provider_payment_id=NEW.provider_payment_id
        AND (d.status<>'won' OR d.currency<>NEW.currency OR d.amount_minor>NEW.amount_minor));
  END IF;
  RETURN NEW;
END
$body$;
ALTER FUNCTION studio.apply_initial_dispute_hold() OWNER TO studio_policy;
REVOKE ALL ON FUNCTION studio.apply_initial_dispute_hold() FROM PUBLIC;
CREATE TRIGGER payment_capture_initial_dispute_hold BEFORE INSERT ON studio.payment_captures
  FOR EACH ROW EXECUTE FUNCTION studio.apply_initial_dispute_hold();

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
        WHERE al.obligation_id=o.id AND NOT c.dispute_hold AND NOT EXISTS (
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

CREATE OR REPLACE FUNCTION studio.preparation_is_current(prep studio.delivery_preparations) RETURNS boolean
LANGUAGE sql STABLE SET search_path=pg_catalog,studio AS $body$
  SELECT EXISTS (
    SELECT 1 FROM studio.projects p
    JOIN studio.brief_submissions b ON b.project_id=p.id AND b.completed_at IS NOT NULL
    JOIN studio.order_items oi ON oi.id=p.order_item_id
    JOIN studio.orders o ON o.id=oi.order_id AND o.status='confirmed'
    JOIN studio.payment_obligations final ON final.order_id=o.id AND final.id=prep.final_obligation_id AND final.kind='final'
    JOIN studio.payment_obligations deposit ON deposit.order_id=o.id AND deposit.kind='deposit' AND deposit.status='satisfied'
    WHERE p.id=prep.project_id AND p.status IN ('in_review','ready_for_delivery')
      AND p.revision=prep.project_revision AND p.active_scope_id=prep.scope_id
      AND deposit.amount_minor+final.amount_minor=o.total_minor
      AND deposit.amount_minor<=(
        SELECT coalesce(sum(greatest(least(al.amount_minor,c.allocated_minor)-c.refunded_minor,0)),0)
        FROM studio.capture_allocations al JOIN studio.payment_captures c ON c.id=al.capture_id AND c.currency=o.currency
        JOIN studio.payment_attempts a ON a.id=c.attempt_id AND a.obligation_id=deposit.id AND a.status='captured'
        WHERE al.obligation_id=deposit.id AND NOT c.dispute_hold AND NOT EXISTS (
          SELECT 1 FROM studio.refunds r WHERE r.capture_id=c.id AND r.status IN ('pending','unknown')))
      AND NOT EXISTS (SELECT 1 FROM studio.revision_requests r WHERE r.project_id=p.id AND r.state IN ('open','acknowledged'))
      AND NOT EXISTS (SELECT 1 FROM studio.milestones m WHERE m.scope_id=prep.scope_id AND m.state<>'completed')
      AND NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(prep.items) item
        WHERE NOT EXISTS (
          SELECT 1 FROM studio.versions v JOIN studio.deliverables d ON d.id=v.deliverable_id
          JOIN studio.version_assets va ON va.version_id=v.id AND va.role IN ('final','source')
          JOIN studio.assets f ON f.id=va.asset_id
          WHERE v.project_id=p.id AND v.id=(item->>'versionId')::uuid AND f.id=(item->>'assetId')::uuid
            AND v.published_at IS NOT NULL AND v.withdrawn_at IS NULL AND d.work_state='completed'
            AND v.number>=d.review_version_number AND f.state='clean'
            AND NOT EXISTS (SELECT 1 FROM studio.versions newer WHERE newer.deliverable_id=d.id
              AND newer.published_at IS NOT NULL AND newer.withdrawn_at IS NULL AND newer.number>v.number)
            AND f.clean_key=item->>'cleanKey' AND f.checksum=item->>'checksum'
            AND f.metadata->>'cleanVersion'=item->>'primaryVersion'
            AND (SELECT a.id FROM studio.approvals a WHERE a.version_id=v.id AND a.decision IS NOT NULL
                 ORDER BY a.created_at DESC,a.id DESC LIMIT 1)=(item->>'approvalId')::uuid
        ))
  )
$body$;

CREATE OR REPLACE FUNCTION studio.release_captured_preparation(target_attempt uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
DECLARE prep studio.delivery_preparations%ROWTYPE; released uuid;
BEGIN
  IF NOT studio.is_billing() THEN RETURN NULL; END IF;
  SELECT dp.* INTO prep FROM studio.payment_attempts a
    JOIN studio.delivery_preparations dp ON dp.id=a.delivery_preparation_id AND dp.final_obligation_id=a.obligation_id
    JOIN studio.payment_obligations po ON po.id=a.obligation_id AND po.kind='final' AND po.status='satisfied'
    WHERE a.id=target_attempt AND a.status='captured'
      AND EXISTS (
        SELECT 1 FROM studio.capture_allocations al JOIN studio.payment_captures c ON c.id=al.capture_id
        JOIN studio.orders o ON o.id=po.order_id AND o.currency=c.currency
        WHERE al.obligation_id=po.id AND c.attempt_id=a.id AND NOT c.dispute_hold AND al.amount_minor-c.refunded_minor>=po.amount_minor
          AND NOT EXISTS (SELECT 1 FROM studio.refunds r WHERE r.capture_id=c.id AND r.status IN ('pending','unknown'))
      );
  IF NOT FOUND THEN RETURN NULL; END IF;
  PERFORM id FROM studio.projects WHERE id=prep.project_id FOR UPDATE;
  SELECT id INTO released FROM studio.delivery_releases WHERE preparation_id=prep.id;
  IF FOUND THEN RETURN released; END IF;
  IF NOT studio.preparation_is_current(prep) THEN RETURN NULL; END IF;
  INSERT INTO studio.delivery_releases(project_id,number,manifest_digest,released_by,preparation_id)
    SELECT prep.project_id,coalesce(max(number),0)+1,prep.manifest_digest,prep.prepared_by,prep.id
    FROM studio.delivery_releases WHERE project_id=prep.project_id RETURNING id INTO released;
  INSERT INTO studio.delivery_items(project_id,release_id,version_id,asset_id,label,format,checksum)
    SELECT prep.project_id,released,(item->>'versionId')::uuid,(item->>'assetId')::uuid,
      item->>'label',item->>'format',item->>'checksum' FROM jsonb_array_elements(prep.items) item;
  UPDATE studio.projects SET status='delivered',revision=revision+1,updated_at=now() WHERE id=prep.project_id;
  RETURN released;
END
$body$;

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
    WHERE ob.order_id=o.id AND ob.kind IN ('full','deposit') AND NOT c.dispute_hold AND NOT EXISTS (
      SELECT 1 FROM studio.refunds r WHERE r.capture_id=c.id AND r.status IN ('pending','unknown')
    )
  ) verified
  WHERE p.id=pid AND studio.scoped_project() IS NULL AND studio.can_project(p.id)
$body$;
