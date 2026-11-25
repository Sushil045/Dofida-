import type { Tx, Database } from "./database.js";
import { redact } from "./config.js";
export async function enqueue(
  tx: Tx,
  type: string,
  key: string,
  payload: unknown,
) {
  return (
    await tx.query(
      `INSERT INTO studio.outbox(type,dedupe_key,payload) VALUES($1,$2,$3) ON CONFLICT(dedupe_key) DO UPDATE SET dedupe_key=EXCLUDED.dedupe_key RETURNING id`,
      [type, key, JSON.stringify(payload)],
    )
  ).rows[0].id as string;
}
export async function audit(
  tx: Tx,
  actorId: string | undefined,
  action: string,
  targetId: string | undefined,
  summary: unknown = {},
) {
  await tx.query(
    "INSERT INTO studio.audit_events(actor_id,action,target_id,summary) VALUES($1,$2,$3,$4)",
    [actorId, action, targetId, JSON.stringify(redact(summary))],
  );
}
export async function rateLimit(
  db: Database,
  key: string,
  limit: number,
  seconds: number,
) {
  const window = Math.floor(Date.now() / 1000 / seconds);
  const result = await db.pool.query(
    `INSERT INTO studio.rate_buckets(key,window_id,count) VALUES($1,$2,1) ON CONFLICT(key,window_id) DO UPDATE SET count=studio.rate_buckets.count+1 RETURNING count`,
    [key, window],
  );
  return result.rows[0].count <= limit;
}
export async function runJob(
  db: Database,
  handler: (job: {
    id: string;
    type: string;
    payload: Record<string, unknown>;
  }) => Promise<void>,
  types?: readonly string[],
) {
  const job = await db.tx(
    undefined,
    async (tx) =>
      (
        await tx.query(
          `UPDATE studio.outbox SET status='processing',attempts=attempts+1,leased_until=now()+interval '2 minutes'
           WHERE id=(SELECT id FROM studio.outbox WHERE ($1::text[] IS NULL OR type=ANY($1))
             AND ((status='pending' AND next_at<=now()) OR (status='processing' AND leased_until<now()))
             ORDER BY next_at,id FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *`,
          [types ?? null],
        )
      ).rows[0],
  );
  if (!job) return false;
  if (job.attempts > 5) {
    await db.pool.query(
      "UPDATE studio.outbox SET status='failed',leased_until=NULL,last_error='LEASE_EXHAUSTED' WHERE id=$1 AND attempts=$2 AND status='processing'",
      [job.id, job.attempts],
    );
    return true;
  }
  const heartbeat=setInterval(()=>{void db.pool.query("UPDATE studio.outbox SET leased_until=now()+interval '2 minutes' WHERE id=$1 AND attempts=$2 AND status='processing'",[job.id,job.attempts]).catch(()=>{});},20000);
  heartbeat.unref();
  try {
    if (
      !(
        await db.pool.query(
          `SELECT 1 FROM studio.inbox WHERE consumer='worker-v1' AND event_id=$1`,
          [job.id],
        )
      ).rowCount
    )
      await handler(job);
    await db.tx(undefined, async (tx) => {
      const completed=await tx.query(`UPDATE studio.outbox SET status='complete',leased_until=NULL WHERE id=$1 AND attempts=$2 AND status='processing' RETURNING id`,[job.id,job.attempts]);
      if(!completed.rowCount)return;
      await tx.query(
        `INSERT INTO studio.inbox(consumer,event_id) VALUES('worker-v1',$1) ON CONFLICT DO NOTHING`,
        [job.id],
      );
    });
  } catch {
    await db.pool.query(
      `UPDATE studio.outbox SET status=CASE WHEN attempts>=5 THEN 'failed' ELSE 'pending' END,next_at=now()+least(1800,power(3,least(attempts,10))*10)*interval '1 second',leased_until=NULL,last_error='PROCESSING_FAILED' WHERE id=$1 AND attempts=$2 AND status='processing'`,
      [job.id,job.attempts],
    );
  }finally{clearInterval(heartbeat);
  }
  return true;
}
