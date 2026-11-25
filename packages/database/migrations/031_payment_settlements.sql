CREATE TABLE studio.payment_settlements (
  capture_id uuid PRIMARY KEY REFERENCES studio.payment_captures(id),
  recorded_by uuid NOT NULL REFERENCES studio.users(id),
  reference text NOT NULL CHECK (reference ~ '^[A-Za-z0-9._:/-]{1,120}$'),
  settled_on date NOT NULL,
  fx_numerator bigint NOT NULL CHECK (fx_numerator > 0),
  fx_denominator bigint NOT NULL CHECK (fx_denominator > 0),
  gross_inr_minor bigint NOT NULL CHECK (gross_inr_minor > 0),
  fee_inr_minor bigint NOT NULL CHECK (fee_inr_minor >= 0),
  fee_tax_inr_minor bigint NOT NULL CHECK (fee_tax_inr_minor >= 0),
  net_inr_minor bigint NOT NULL CHECK (net_inr_minor >= 0),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CHECK (net_inr_minor = gross_inr_minor - fee_inr_minor - fee_tax_inr_minor)
);

ALTER TABLE studio.payment_settlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio.payment_settlements FORCE ROW LEVEL SECURITY;
CREATE POLICY payment_settlement_read ON studio.payment_settlements FOR SELECT TO studio_api USING (
  studio.actor_role() IN ('owner','finance') AND EXISTS (
    SELECT 1 FROM studio.payment_captures c
    JOIN studio.payment_attempts a ON a.id=c.attempt_id
    JOIN studio.payment_obligations p ON p.id=a.obligation_id
    JOIN studio.orders o ON o.id=p.order_id
    WHERE c.id=capture_id AND studio.staff_in_org(o.client_id)
  )
);
CREATE POLICY payment_settlement_record ON studio.payment_settlements FOR INSERT TO studio_api WITH CHECK (
  recorded_by=studio.actor_id() AND studio.actor_role() IN ('owner','finance') AND EXISTS (
    SELECT 1 FROM studio.payment_captures c
    JOIN studio.payment_attempts a ON a.id=c.attempt_id
    JOIN studio.payment_obligations p ON p.id=a.obligation_id
    JOIN studio.orders o ON o.id=p.order_id
    WHERE c.id=capture_id AND studio.staff_in_org(o.client_id)
      AND (c.currency<>'INR' OR fx_numerator=fx_denominator)
      AND gross_inr_minor=div(2*c.amount_minor::numeric*fx_numerator+fx_denominator,2*fx_denominator::numeric)
  )
);
GRANT SELECT, INSERT ON studio.payment_settlements TO studio_api;
