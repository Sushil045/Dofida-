import { z } from "zod";
import type { Registry } from "../platform/http.js";
import type { Tx } from "../platform/database.js";
import { pinOrganization, recent, staff } from "../platform/access.js";
import { minorAmount } from "../platform/config.js";
import { ensure, missing } from "../platform/errors.js";
import { audit } from "../platform/outbox.js";
import { empty, money } from "./catalog.js";

const settlementInput = z.strictObject({
  reference: z.string().regex(/^[A-Za-z0-9._:/-]{1,120}$/),
  settledOn: z.iso.date(),
  fxNumerator: money,
  fxDenominator: money,
  grossInrMinor: money,
  feeInrMinor: money,
  feeTaxInrMinor: money,
  netInrMinor: money,
});

async function scopedCapture(tx: Tx, id: string) {
  const { rows: [capture] } = await tx.query<{
    client_id: string; currency: string; amount_minor: string;
  }>(
    `SELECT o.client_id, c.currency, c.amount_minor
     FROM studio.payment_captures c
     JOIN studio.payment_attempts a ON a.id=c.attempt_id
     JOIN studio.payment_obligations p ON p.id=a.obligation_id
     JOIN studio.orders o ON o.id=p.order_id
     WHERE c.id=$1 AND studio.staff_in_org(o.client_id)`,
    [id],
  );
  if (!capture) throw missing();
  await pinOrganization(tx, capture.client_id);
  return capture;
}

async function readSettlement(tx: Tx, id: string) {
  const { rows: [settlement] } = await tx.query<z.infer<typeof settlementInput>>(
    `SELECT reference, settled_on::text AS "settledOn",
       fx_numerator AS "fxNumerator", fx_denominator AS "fxDenominator",
       gross_inr_minor AS "grossInrMinor", fee_inr_minor AS "feeInrMinor",
       fee_tax_inr_minor AS "feeTaxInrMinor", net_inr_minor AS "netInrMinor"
     FROM studio.payment_settlements WHERE capture_id=$1`,
    [id],
  );
  if (!settlement) throw missing();
  return settlement;
}

export function paymentSettlementRoutes(registry: Registry) {
  const path = "/staff/payments/:id/settlement";
  registry.add("GET", path, "staff", empty, async c => {
    const actor = staff(c.actor, ["owner", "finance"]);
    return c.db.tx(actor, async tx => {
      const id = c.params.id!;
      const capture = await scopedCapture(tx, id);
      return {
        ...await readSettlement(tx, id),
        captureCurrency: capture.currency,
        captureAmountMinor: capture.amount_minor,
      };
    });
  });
  registry.add("POST", path, "staff", settlementInput, async (c, input) => {
    const actor = staff(c.actor, ["owner", "finance"]);
    recent(actor);
    return c.db.tx(actor, async tx => {
      const id = c.params.id!;
      const capture = await scopedCapture(tx, id);
      const numerator = minorAmount(input.fxNumerator);
      const denominator = minorAmount(input.fxDenominator);
      const gross = minorAmount(input.grossInrMinor);
      const fee = minorAmount(input.feeInrMinor);
      const feeTax = minorAmount(input.feeTaxInrMinor);
      const net = minorAmount(input.netInrMinor);
      ensure(numerator > 0n && denominator > 0n && (capture.currency !== "INR" || numerator === denominator),
        422, "SETTLEMENT_FX", "Use a positive FX ratio and a 1:1 ratio for INR");
      // The ratio converts capture minor units directly to INR paise, with ties rounded up.
      const converted = (2n * BigInt(capture.amount_minor) * numerator + denominator) / (2n * denominator);
      ensure(gross > 0n && gross === converted && net === gross - fee - feeTax,
        422, "SETTLEMENT_TOTAL", "Settlement gross or net does not match the recorded components");
      const inserted = await tx.query(
        `INSERT INTO studio.payment_settlements (
           capture_id, recorded_by, reference, settled_on, fx_numerator, fx_denominator,
           gross_inr_minor, fee_inr_minor, fee_tax_inr_minor, net_inr_minor
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (capture_id) DO NOTHING`,
        [id, actor.id, input.reference, input.settledOn, input.fxNumerator, input.fxDenominator,
          input.grossInrMinor, input.feeInrMinor, input.feeTaxInrMinor, input.netInrMinor],
      );
      const saved = await readSettlement(tx, id);
      ensure(Object.entries(input).every(([key, value]) => saved[key as keyof typeof saved] === value),
        409, "SETTLEMENT_ALREADY_RECORDED", "A different settlement is already recorded for this capture");
      if (inserted.rowCount) await audit(tx, actor.id, "payment.settlement_recorded", id);
      return { ...saved, captureCurrency: capture.currency, captureAmountMinor: capture.amount_minor };
    });
  });
}
