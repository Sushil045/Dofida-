import { z } from "zod";
import type { Registry } from "../platform/http.js";
import type { Tx } from "../platform/database.js";
import { pinOrganization, recent, staff } from "../platform/access.js";
import { ensure, missing } from "../platform/errors.js";
import { audit } from "../platform/outbox.js";
import { once } from "../platform/idempotency.js";
import { empty } from "./catalog.js";

const dateRange=z.strictObject({ from:z.iso.date(), until:z.iso.date() });
type DateRange=z.infer<typeof dateRange>;

function checkRange({from,until}:DateRange) {
  const days=(Date.parse(until)-Date.parse(from))/86400000;
  ensure(days>=1 && days<=93,422,"REPORT_RANGE","Choose a report window of 1 to 93 days");
}

async function scope(tx:Tx, clientId:string) {
  const {rows:[permission]}=await tx.query("SELECT studio.staff_in_org($1) AS allowed",[clientId]);
  if(!permission?.allowed)throw missing();
  await pinOrganization(tx,clientId);
}

async function financeSummary(tx:Tx, clientId:string, range:DateRange) {
  const {rows:currencies}=await tx.query(
    `WITH cohort AS MATERIALIZED (
       SELECT id,currency,total_minor,status FROM studio.orders
       WHERE client_id=$1 AND created_at >= ($2::date::timestamp AT TIME ZONE 'UTC')
         AND created_at < ($3::date::timestamp AT TIME ZONE 'UTC')
     ), receipts AS (
       SELECT o.id,sum(c.allocated_minor) AS allocated,
         sum(least(c.refunded_minor,c.allocated_minor)) AS refunded
       FROM cohort o JOIN studio.payment_obligations p ON p.order_id=o.id
       JOIN studio.payment_attempts a ON a.obligation_id=p.id AND a.status='captured'
       JOIN studio.payment_captures c ON c.attempt_id=a.id AND c.currency=o.currency
       GROUP BY o.id
     )
     SELECT o.currency,count(*)::int AS orders,
       coalesce(sum(o.total_minor) FILTER(WHERE o.status='confirmed'),0)::text AS booked_minor,
       coalesce(sum(receipts.allocated),0)::text AS allocated_minor,
       coalesce(sum(receipts.refunded),0)::text AS refunded_allocations_minor
     FROM cohort o LEFT JOIN receipts ON receipts.id=o.id
     GROUP BY o.currency ORDER BY o.currency`,
    [clientId,range.from,range.until],
  );
  return {kind:"order_cohort",from:range.from,until:range.until,timeZone:"UTC",currencies};
}

export function reportRoutes(r:Registry) {
  r.add("GET","/staff/organizations/:id/project-report","staff",empty,async c=>{
    const actor=staff(c.actor,["owner","manager"]);
    return c.db.tx(actor,async tx=>{
      await scope(tx,c.params.id!);
      const {rows:stages}=await tx.query(
        "SELECT status,count(*)::int AS projects FROM studio.projects WHERE client_id=$1 GROUP BY status ORDER BY status",
        [c.params.id],
      );
      return {stages};
    });
  });
  r.add("GET","/staff/organizations/:id/finance-report","staff",empty,async c=>{
    const actor=staff(c.actor,["owner","finance"]);
    const params=dateRange.safeParse(c.req.query);
    ensure(params.success,400,"REPORT_RANGE","Provide from and until dates");
    checkRange(params.data);
    return c.db.tx(actor,async tx=>{
      await scope(tx,c.params.id!);
      return financeSummary(tx,c.params.id!,params.data);
    });
  });
  r.add("POST","/staff/organizations/:id/finance-report-exports","staff",dateRange.extend({
    reason:z.string().trim().min(5).max(1000),
  }),async(c,input)=>{
    const actor=staff(c.actor,["owner","finance"]);
    recent(actor);
    checkRange(input);
    return c.db.tx(actor,async tx=>{
      const clientId=c.params.id!;
      await scope(tx,clientId);
      return once(tx,c.config.secret,actor.id,"finance-export:"+clientId,c.key,input,async()=>{
        const report=await financeSummary(tx,clientId,input);
        const {rows:[saved]}=await tx.query(
          "INSERT INTO studio.finance_report_exports(client_id,requested_by,report) VALUES($1,$2,$3) RETURNING id,expires_at",
          [clientId,actor.id,JSON.stringify(report)],
        );
        await audit(tx,actor.id,"finance_report.exported",saved.id,{clientId,from:input.from,until:input.until,reason:input.reason});
        return saved;
      });
    });
  });
  r.add("GET","/staff/finance-report-exports/:id","staff",empty,async c=>{
    const actor=staff(c.actor,["owner","finance"]);
    return c.db.tx(actor,async tx=>{
      const {rows:[saved]}=await tx.query("SELECT report,expires_at FROM studio.finance_report_exports WHERE id=$1",[c.params.id]);
      if(!saved)throw missing();
      return saved;
    });
  });
}
