BEGIN;

DO $guard$
DECLARE
  entry record;
BEGIN
  IF current_user <> 'dofida_migrator' THEN
    RAISE EXCEPTION 'Use the dedicated Dofida migration login';
  END IF;
  FOR entry IN
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'dofida' AND tablename <> '_prisma_migrations'
  LOOP
    EXECUTE format('ALTER TABLE dofida.%I ENABLE ROW LEVEL SECURITY', entry.tablename);
    EXECUTE format('ALTER TABLE dofida.%I FORCE ROW LEVEL SECURITY', entry.tablename);
  END LOOP;

  FOR entry IN
    SELECT table_name, column_name
    FROM information_schema.columns
    WHERE table_schema = 'dofida' AND data_type = 'bigint'
      AND (column_name LIKE '%Minor' OR column_name IN ('bytes', 'maxBytes', 'costMicros'))
  LOOP
    EXECUTE format('ALTER TABLE dofida.%I ADD CONSTRAINT %I CHECK (%I >= 0)',
      entry.table_name, entry.table_name || '_' || entry.column_name || '_nonnegative', entry.column_name);
  END LOOP;

  FOR entry IN
    SELECT table_name, column_name
    FROM information_schema.columns
    WHERE table_schema = 'dofida' AND column_name IN ('currency', 'defaultCurrency')
  LOOP
    EXECUTE format('ALTER TABLE dofida.%I ADD CONSTRAINT %I CHECK (%I ~ %L)',
      entry.table_name, entry.table_name || '_' || entry.column_name || '_code', entry.column_name, '^[A-Z]{3}$');
  END LOOP;

  IF to_regclass('auth.users') IS NOT NULL THEN
    ALTER TABLE dofida."Profile" ADD CONSTRAINT "Profile_auth_provider_fk"
      FOREIGN KEY ("authUserId") REFERENCES auth.users(id) ON DELETE SET NULL ON UPDATE RESTRICT;
  END IF;
END
$guard$;

ALTER TABLE dofida."QuoteVersion"
  ADD CONSTRAINT "QuoteVersion_deposit_bound" CHECK ("depositMinor" <= "totalMinor"),
  ADD CONSTRAINT "QuoteVersion_acceptance_evidence"
    CHECK (("acceptedAt" IS NULL) = ("acceptedById" IS NULL) AND
           (status <> 'ACCEPTED' OR "acceptedAt" IS NOT NULL));
ALTER TABLE dofida."Project"
  ADD CONSTRAINT "Project_revision_bound"
    CHECK ("revisionUsed" >= 0 AND "revisionAllowance" >= "revisionUsed");
ALTER TABLE dofida."Asset"
  ADD CONSTRAINT "Asset_clean_checksum" CHECK ("scanState" <> 'CLEAN' OR sha256 ~ '^[a-f0-9]{64}$' AND sha256 IS NOT NULL);
ALTER TABLE dofida."LedgerEntry"
  ADD CONSTRAINT "LedgerEntry_source" CHECK (num_nonnulls("invoiceId", "receiptId") = 1),
  ADD CONSTRAINT "LedgerEntry_side" CHECK (side IN ('DEBIT', 'CREDIT'));
ALTER TABLE dofida."Refund"
  ADD CONSTRAINT "Refund_distinct_reviewer" CHECK ("requestedById" <> "approvedById");

CREATE FUNCTION dofida.reject_history_mutation() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  RAISE EXCEPTION 'Financial and audit history is append-only' USING ERRCODE = '23514';
END
$$;
REVOKE ALL ON FUNCTION dofida.reject_history_mutation() FROM PUBLIC;

CREATE TRIGGER audit_event_immutable BEFORE UPDATE OR DELETE ON dofida."AuditEvent"
  FOR EACH ROW EXECUTE FUNCTION dofida.reject_history_mutation();
CREATE TRIGGER ledger_entry_immutable BEFORE UPDATE OR DELETE ON dofida."LedgerEntry"
  FOR EACH ROW EXECUTE FUNCTION dofida.reject_history_mutation();
CREATE TRIGGER payment_allocation_immutable BEFORE UPDATE OR DELETE ON dofida."PaymentAllocation"
  FOR EACH ROW EXECUTE FUNCTION dofida.reject_history_mutation();
CREATE TRIGGER allocation_reversal_immutable BEFORE UPDATE OR DELETE ON dofida."AllocationReversal"
  FOR EACH ROW EXECUTE FUNCTION dofida.reject_history_mutation();

CREATE INDEX outbox_unpublished ON dofida."OutboxEvent" ("createdAt", id) WHERE "publishedAt" IS NULL;
CREATE INDEX webhook_unprocessed ON dofida."WebhookInbox" ("createdAt", id) WHERE "processedAt" IS NULL;
CREATE INDEX download_grant_unredeemed ON dofida."DownloadGrant" ("expiresAt", id) WHERE "redeemedAt" IS NULL;

-- The target tables are staged with default-deny RLS. Each domain migration
-- will add only the grants and policies it needs when its repository is moved.
REVOKE ALL ON ALL TABLES IN SCHEMA dofida FROM PUBLIC, dofida_api, dofida_worker;
COMMIT;
