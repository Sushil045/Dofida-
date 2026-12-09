import type {Database} from '../../api/src/platform/database.js';
import {enqueue} from '../../api/src/platform/outbox.js';

// F19-02: if queued jobs are lost (queue wiped, restored from an older backup, or a broker failure),
// rebuild them from the durable PostgreSQL records. Payment and approval state never live in the queue.
// shortcut: covers payment reconciliation and unsent mail; media jobs need a per-project RLS context, add when asset rebuild is required.
export async function rebuildQueue(db:Database){
  const stamp=Date.now();
  const payments=await db.tx(undefined,async tx=>{
    const {rows}=await tx.query(
      `SELECT a.id FROM studio.payment_attempts a
       WHERE a.status IN ('unknown','active')
         AND NOT EXISTS (SELECT 1 FROM studio.outbox o WHERE o.type='payment.reconcile' AND o.status IN ('pending','processing')
           AND o.payload->>'attemptId'=a.id::text)`);
    for(const row of rows)await enqueue(tx,'payment.reconcile','payment-reconcile:'+row.id+':rebuild-'+stamp,{attemptId:row.id});
    return rows.length;
  },'billing');
  const mail=await db.tx(undefined,async tx=>{
    const {rows}=await tx.query(
      `SELECT e.id FROM studio.secure_envelopes e
       WHERE e.consumed_at IS NULL AND e.expires_at>now()
         AND NOT EXISTS (SELECT 1 FROM studio.outbox o WHERE o.type='mail' AND o.status IN ('pending','processing')
           AND o.payload->>'envelopeId'=e.id::text)`);
    for(const row of rows)await enqueue(tx,'mail','mail-envelope:'+row.id+':rebuild-'+stamp,{envelopeId:row.id});
    return rows.length;
  });
  return {payments,mail};
}
