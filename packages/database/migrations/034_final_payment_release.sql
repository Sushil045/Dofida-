ALTER TABLE studio.delivery_preparations ADD UNIQUE (id,final_obligation_id);
ALTER TABLE studio.payment_attempts ADD COLUMN delivery_preparation_id uuid,
  ADD FOREIGN KEY (delivery_preparation_id,obligation_id) REFERENCES studio.delivery_preparations(id,final_obligation_id);
ALTER TABLE studio.delivery_releases ADD COLUMN preparation_id uuid UNIQUE REFERENCES studio.delivery_preparations(id);
CREATE FUNCTION studio.guard_prepared_attempt() RETURNS trigger LANGUAGE plpgsql
SET search_path=pg_catalog,studio AS $body$
BEGIN
  IF NEW.delivery_preparation_id IS DISTINCT FROM OLD.delivery_preparation_id THEN
    RAISE EXCEPTION 'Payment preparation is immutable' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END
$body$;
CREATE TRIGGER payment_preparation_immutable BEFORE UPDATE OF delivery_preparation_id ON studio.payment_attempts
FOR EACH ROW EXECUTE FUNCTION studio.guard_prepared_attempt();
REVOKE ALL ON FUNCTION studio.guard_prepared_attempt() FROM PUBLIC;

DO $body$
DECLARE name text;
BEGIN
  FOREACH name IN ARRAY ARRAY['delivery_preparations','deliverables','versions','assets','approvals',
    'version_assets','milestones','revision_requests','delivery_releases']
  LOOP
    EXECUTE format('GRANT SELECT ON studio.%I TO studio_policy',name);
    EXECUTE format('CREATE POLICY final_delivery_lookup ON studio.%I FOR SELECT TO studio_policy USING (true)',name);
  END LOOP;
END
$body$;
GRANT INSERT ON studio.delivery_releases,studio.delivery_items TO studio_policy;
GRANT UPDATE(status,revision,updated_at) ON studio.projects TO studio_policy;
CREATE POLICY final_delivery_release ON studio.delivery_releases FOR INSERT TO studio_policy WITH CHECK (preparation_id IS NOT NULL);
CREATE POLICY final_delivery_items ON studio.delivery_items FOR INSERT TO studio_policy WITH CHECK (true);
CREATE POLICY final_delivery_project ON studio.projects FOR UPDATE TO studio_policy USING (true) WITH CHECK (status='delivered');

CREATE FUNCTION studio.preparation_is_current(prep studio.delivery_preparations) RETURNS boolean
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
        WHERE al.obligation_id=deposit.id AND NOT EXISTS (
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
ALTER FUNCTION studio.preparation_is_current(studio.delivery_preparations) OWNER TO studio_policy;
REVOKE ALL ON FUNCTION studio.preparation_is_current(studio.delivery_preparations) FROM PUBLIC;

CREATE FUNCTION studio.final_checkout_preparation(obligation uuid, bucket text, region text, origin text)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,studio AS $body$
  SELECT prep.id FROM studio.delivery_preparations prep
  JOIN studio.payment_obligations po ON po.id=prep.final_obligation_id AND po.status='pending'
  JOIN studio.orders o ON o.id=po.order_id
  WHERE po.id=obligation AND studio.org_role(o.client_id) IN ('buyer','billing')
    AND prep.recovery_bucket=bucket AND prep.recovery_region=region AND prep.recovery_origin IS NOT DISTINCT FROM origin
    AND studio.preparation_is_current(prep)
  ORDER BY prep.prepared_at DESC,prep.id DESC LIMIT 1
$body$;
ALTER FUNCTION studio.final_checkout_preparation(uuid,text,text,text) OWNER TO studio_policy;
REVOKE ALL ON FUNCTION studio.final_checkout_preparation(uuid,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION studio.final_checkout_preparation(uuid,text,text,text) TO studio_api;

CREATE FUNCTION studio.release_captured_preparation(target_attempt uuid) RETURNS uuid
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
        WHERE al.obligation_id=po.id AND c.attempt_id=a.id AND al.amount_minor-c.refunded_minor>=po.amount_minor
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
ALTER FUNCTION studio.release_captured_preparation(uuid) OWNER TO studio_policy;
REVOKE ALL ON FUNCTION studio.release_captured_preparation(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION studio.release_captured_preparation(uuid) TO studio_api,studio_worker;
