ALTER TABLE studio.quote_revisions
  ADD COLUMN terms jsonb,
  ADD COLUMN terms_hash text,
  ADD CONSTRAINT quote_terms_snapshot CHECK (
    (terms IS NULL AND terms_hash IS NULL)
    OR (terms IS NOT NULL AND jsonb_typeof(terms) = 'object'
        AND terms_hash IS NOT NULL AND terms_hash ~ '^[a-f0-9]{64}$')
  );

CREATE TRIGGER order_item_snapshot_immutable BEFORE UPDATE ON studio.order_items
FOR EACH ROW EXECUTE FUNCTION studio.guard_immutable('');
