import { z } from "zod";
import type { Registry } from "../platform/http.js";
import { buyerClient, recent, staff, user } from "../platform/access.js";
import { ensure, missing } from "../platform/errors.js";
import { minorAmount } from "../platform/config.js";
import { audit } from "../platform/outbox.js";
import { empty, money, uuid } from "./catalog.js";

export function recurringPlanRoutes(r: Registry) {
  r.add("POST", "/staff/organizations/:id/recurring-plans", "staff", z.strictObject({
    title: z.string().trim().min(1).max(160),
    currency: z.string().regex(/^[A-Z]{3}$/),
    totalMinor: money,
    units: z.number().int().min(1).max(1000),
    maxActive: z.number().int().min(1).max(1000),
    includedRevisions: z.number().int().min(0).max(100),
    terms: z.string().trim().min(5).max(4000),
    cancellationPolicy: z.literal("utc_month_end"),
    replacesId: uuid.optional(),
  }), async (c, input) => {
    const actor = staff(c.actor, ["owner"]);
    recent(actor);
    ensure(minorAmount(input.totalMinor) > 0n && input.maxActive <= input.units,
      422, "INVALID_PLAN", "Set a positive price and an active limit within the allowance");
    return c.db.tx(actor, async tx => {
      const clientId = c.params.id!;
      const id = crypto.randomUUID();
      let seriesId = id;
      if (input.replacesId) {
        const { rows: [previous] } = await tx.query(
          "SELECT series_id,cancel_at FROM studio.manual_recurring_plans WHERE id=$1 AND client_id=$2",
          [input.replacesId, clientId],
        );
        if (!previous) throw missing();
        ensure(previous.cancel_at, 409, "PLAN_STILL_ACTIVE", "The buyer must schedule the previous version to end before replacement");
        seriesId = previous.series_id;
      }
      const { rows: [plan] } = await tx.query(
        `INSERT INTO studio.manual_recurring_plans
         (id,client_id,series_id,replaces,title,currency,total_minor,units,max_active,included_revisions,terms)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         ON CONFLICT(replaces) DO NOTHING RETURNING *`,
        [id, clientId, seriesId, input.replacesId ?? null, input.title, input.currency,
          input.totalMinor, input.units, input.maxActive, input.includedRevisions, input.terms],
      );
      ensure(plan, 409, "PLAN_ALREADY_REPLACED", "This plan already has a replacement");
      await audit(tx, actor.id, "recurring_plan.created", id, { clientId });
      return plan;
    });
  });

  r.add("POST", "/staff/recurring-plans/:id/cycles", "staff", z.strictObject({
    orderId: uuid, startsOn: z.iso.date().refine(value => value.endsWith("-01")),
  }), async (c, input) => {
    const actor = staff(c.actor, ["owner"]);
    recent(actor);
    return c.db.tx(actor, async tx => {
      const { rows: [plan] } = await tx.query(
        `SELECT p.*, p.cancel_at::text AS cancellation, prior.cancel_at::text AS prior_end
         FROM studio.manual_recurring_plans p
         LEFT JOIN studio.manual_recurring_plans prior ON prior.id=p.replaces WHERE p.id=$1`,
        [c.params.id],
      );
      if (!plan) throw missing();
      await tx.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", ["recurring:" + plan.series_id]);
      const { rows: [current] } = await tx.query(
        `SELECT cancel_at::text AS cancellation,
           date_trunc('month',accepted_at AT TIME ZONE 'UTC')::date::text AS accepted_month,
           date_trunc('month',now() AT TIME ZONE 'UTC')::date::text AS current_month
         FROM studio.manual_recurring_plans WHERE id=$1`, [plan.id],
      );
      const { rows: [existing] } = await tx.query(
        "SELECT * FROM studio.manual_recurring_cycles WHERE series_id=$1 AND starts_on=$2", [plan.series_id, input.startsOn],
      );
      if (existing) {
        ensure(existing.order_id === input.orderId && existing.plan_id === plan.id,
          409, "CYCLE_CONFLICT", "A different order or plan already covers the cycle");
        return existing;
      }
      ensure(current.accepted_month && input.startsOn >= current.accepted_month && input.startsOn <= current.current_month &&
        (!current.cancellation || input.startsOn < current.cancellation) &&
        (!plan.replaces || (plan.prior_end && input.startsOn >= plan.prior_end)),
        409, "CYCLE_OUTSIDE_PLAN", "The cycle is outside the plan period");
      const { rows: [order] } = await tx.query(
        "SELECT id,client_id,currency,total_minor,status FROM studio.orders WHERE id=$1", [input.orderId],
      );
      ensure(order?.client_id === plan.client_id && order.currency === plan.currency &&
        order.total_minor === plan.total_minor && order.status === "confirmed",
        422, "RECURRING_ORDER_MISMATCH", "The accepted order must match this plan");
      const { rows: [cycle] } = await tx.query(
        `INSERT INTO studio.manual_recurring_cycles(client_id,series_id,plan_id,order_id,starts_on)
         VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING *`,
        [plan.client_id,plan.series_id,plan.id,order.id,input.startsOn],
      );
      ensure(cycle, 409, "CYCLE_CONFLICT", "The order is already associated with a cycle");
      await audit(tx, actor.id, "recurring_cycle.linked", cycle.id, { planId: plan.id });
      return cycle;
    });
  });

  r.add("GET", "/recurring-plans/:id", "user", empty, async c => {
    const actor = user(c.actor);
    return c.db.tx(actor, async tx => {
      const { rows: [plan] } = await tx.query("SELECT * FROM studio.manual_recurring_plans WHERE id=$1", [c.params.id]);
      if (!plan) throw missing();
      const { rows: cycles } = await tx.query(
        `SELECT cy.id,cy.starts_on,cy.order_id,
           CASE WHEN o.status='confirmed' AND
             (SELECT sum(p.amount_minor)=o.total_minor AND bool_and(p.status='satisfied' AND p.amount_minor<=(
               SELECT coalesce(sum(greatest(least(a.amount_minor,cap.allocated_minor)-cap.refunded_minor,0)),0)
               FROM studio.capture_allocations a
               JOIN studio.payment_captures cap ON cap.id=a.capture_id AND cap.currency=o.currency
               JOIN studio.payment_attempts att ON att.id=cap.attempt_id AND att.obligation_id=p.id AND att.status='captured'
               WHERE a.obligation_id=p.id AND NOT cap.dispute_hold AND NOT EXISTS (
                 SELECT 1 FROM studio.refunds refund WHERE refund.capture_id=cap.id AND refund.status IN ('pending','unknown')
               )
             )) FROM studio.payment_obligations p WHERE p.order_id=o.id) IS TRUE
           THEN $2::int ELSE 0 END AS credited_units
         FROM studio.manual_recurring_cycles cy JOIN studio.orders o ON o.id=cy.order_id
         WHERE cy.plan_id=$1 ORDER BY cy.starts_on DESC LIMIT 24`, [plan.id,plan.units],
      );
      return { ...plan, billingMode: "manual_order", cancellationPolicy: "utc_month_end", cycles };
    });
  });

  r.add("POST", "/recurring-plans/:id/accept", "user", z.strictObject({
    cancellationPolicy: z.literal("utc_month_end"),
  }), async c => {
    const actor = user(c.actor);
    return c.db.tx(actor, async tx => {
      const { rows: [plan] } = await tx.query("SELECT * FROM studio.manual_recurring_plans WHERE id=$1", [c.params.id]);
      if (!plan) throw missing();
      await buyerClient(tx, actor, plan.client_id);
      await tx.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", ["recurring:" + plan.series_id]);
      const { rows: [accepted] } = await tx.query(
        `UPDATE studio.manual_recurring_plans SET accepted_at=now(),accepted_by=$2
         WHERE id=$1 AND accepted_at IS NULL AND cancel_at IS NULL RETURNING id,accepted_at`, [plan.id,actor.id],
      );
      if (accepted) {
        await audit(tx, actor.id, "recurring_plan.accepted", plan.id);
        return accepted;
      }
      const { rows: [previous] } = await tx.query(
        "SELECT id,accepted_at FROM studio.manual_recurring_plans WHERE id=$1 AND accepted_by=$2 AND cancel_at IS NULL",
        [plan.id,actor.id],
      );
      ensure(previous,409,"PLAN_UNAVAILABLE","The plan is unavailable for acceptance");
      return previous;
    });
  });

  r.add("POST", "/recurring-plans/:id/cancel", "user", empty, async c => {
    const actor = user(c.actor);
    return c.db.tx(actor, async tx => {
      const { rows: [plan] } = await tx.query("SELECT * FROM studio.manual_recurring_plans WHERE id=$1", [c.params.id]);
      if (!plan) throw missing();
      await buyerClient(tx, actor, plan.client_id);
      await tx.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", ["recurring:" + plan.series_id]);
      const { rows: [updated] } = await tx.query(
        `UPDATE studio.manual_recurring_plans SET cancel_at=
           (date_trunc('month',now() AT TIME ZONE 'UTC') + interval '1 month')::date
         WHERE id=$1 AND accepted_at IS NOT NULL AND cancel_at IS NULL RETURNING cancel_at::text`, [plan.id],
      );
      if (updated) {
        await audit(tx, actor.id, "recurring_plan.cancellation_requested", plan.id, updated);
        return updated;
      }
      const { rows: [previous] } = await tx.query(
        "SELECT cancel_at::text FROM studio.manual_recurring_plans WHERE id=$1", [plan.id],
      );
      ensure(previous?.cancel_at,409,"PLAN_NOT_ACCEPTED","Accept the plan before scheduling cancellation");
      return previous;
    });
  });
}
