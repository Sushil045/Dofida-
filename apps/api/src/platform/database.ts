import pg from "pg";
export interface Actor {
  id: string;
  role: "customer" | "creative" | "manager" | "owner" | "finance" | "support";
  mfa: boolean;
  sessionId: string;
  authenticatedAt: Date;
  projectId?: string;
  csrfDigest: string;
}
export type Tx = pg.PoolClient;
export class Database {
  readonly pool: pg.Pool;
  constructor(url: string, poolMax = 8) {
    this.pool = new pg.Pool({
      connectionString: url,
      max: poolMax,
      connectionTimeoutMillis: 3000,
      statement_timeout: 5000,
      idle_in_transaction_session_timeout: 10000,
    });
  }
  async requireRuntimeRole(expected: "studio_api" | "studio_worker") {
    const { rows } = await this.pool.query<{ safe: boolean }>(
      `SELECT current_user::text = $1 AND session_user = current_user AND NOT EXISTS (
         SELECT 1 FROM pg_roles
         WHERE (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb OR rolreplication OR rolname='studio_policy')
           AND pg_has_role(current_user, oid, 'MEMBER')
       ) AND NOT EXISTS (
         SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
         WHERE n.nspname IN ('studio', 'dofida') AND c.relkind IN ('r', 'p')
           AND pg_has_role(current_user, c.relowner, 'MEMBER')
       ) AS safe`,
      [expected],
    );
    if (!rows[0]?.safe) throw new Error(`Database requires the restricted ${expected} role`);
  }
  async tx<T>(
    actor: Actor | undefined,
    fn: (tx: Tx) => Promise<T>,
    system: "" | "billing" | "media_job" | "upload_body" | "tracking_summary" = "",
  ): Promise<T> {
    const tx = await this.pool.connect();
    try {
      await tx.query("BEGIN");
      await tx.query(
        `SELECT set_config('studio.actor_id',$1,true),set_config('studio.project_id',$2,true),set_config('studio.mfa',$3,true),set_config('studio.system',$4,true),set_config('studio.session_id',$5,true),set_config('studio.organization_id','',true)`,
        [
          actor?.id ?? "",
          actor?.projectId ?? "",
          String(actor?.mfa ?? false),
          system,
          actor?.sessionId ?? "",
        ],
      );
      const result = await fn(tx);
      await tx.query("COMMIT");
      return result;
    } catch (error) {
      await tx.query("ROLLBACK");
      throw error;
    } finally {
      tx.release();
    }
  }
  async close() {
    await this.pool.end();
  }
}
