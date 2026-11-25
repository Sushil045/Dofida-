export const privateUploadScanLimitMiB = 100;

export interface RuntimeConfig {
  production: boolean;
  databaseUrl: string;
  databasePoolMax: number;
  secret: string;
  envelopeKey: string;
  origin: string;
  host: string;
  port: number;
  mailTransport: "local" | "smtp";
  smtpUrl?: string;
  mailFrom?: string;
  storageMode: "local" | "s3";
  s3: {
    endpoint?: string;
    region?: string;
    bucket?: string;
    key?: string;
    secret?: string;
  };
  deliveryRecovery?: {
    endpoint?: string;
    region: string;
    bucket: string;
    key: string;
    secret: string;
  };
  razorpay: { key?: string; secret?: string; webhookSecret?: string; accountId?: string };
  cashfree: { webhookSecret?: string; sandboxClientId?: string; sandboxSecret?: string };
  localBriefDrafting: boolean;
  oidc: { issuer?: string; clientId?: string; secret?: string };
  supabase?: { issuer: string; key: string; bridgeSecret: string };
  scanCommand?: string;
  storageRoot?: string;
  mailRoot?: string;
  ffmpegCommand?: string;
  ffprobeCommand?: string;
}
export function parseConfig(
  env: NodeJS.ProcessEnv,
  processKind: "api" | "worker" = "api",
): RuntimeConfig {
  if (
    !["development", "test", "production"].includes(
      env.NODE_ENV ?? "development",
    )
  )
    throw new Error("Invalid NODE_ENV");
  const production = env.NODE_ENV === "production";
  if (!env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  let database: URL;
  try {
    database = new URL(env.DATABASE_URL);
  } catch {
    throw new Error("Invalid DATABASE_URL");
  }
  if (!["postgres:", "postgresql:"].includes(database.protocol))
    throw new Error("Invalid DATABASE_URL");
  if (env.MIGRATION_DATABASE_URL === env.DATABASE_URL ||
      env.DOFIDA_MIGRATION_DATABASE_URL === env.DATABASE_URL)
    throw new Error("Runtime database credentials must be separate from migration credentials");
  const poolCeiling = processKind === "worker" ? 4 : 8;
  const databasePoolMax = Number(
    env[processKind === "worker" ? "WORKER_DATABASE_POOL_MAX" : "API_DATABASE_POOL_MAX"] ?? poolCeiling,
  );
  if (!Number.isInteger(databasePoolMax) || databasePoolMax < 1 || databasePoolMax > poolCeiling)
    throw new Error(`Invalid ${processKind} database pool size (expected 1–${poolCeiling})`);
  if (!env.TOKEN_SECRET || !/^[a-f0-9]{64,}$/i.test(env.TOKEN_SECRET))
    throw new Error(
      "TOKEN_SECRET requires at least 32 random bytes encoded as hex",
    );
  if (!env.ENVELOPE_KEY || !/^[a-f0-9]{64}$/i.test(env.ENVELOPE_KEY))
    throw new Error("ENVELOPE_KEY requires 32 random bytes encoded as hex");
  const origin = new URL(env.PUBLIC_ORIGIN ?? "http://127.0.0.1:4100").origin;
  const port = Number(env.PORT ?? 4100);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Invalid PORT");
  const mailTransport = env.MAIL_TRANSPORT ?? "local",
    storageMode = env.STORAGE_MODE ?? "local";
  if (
    !["local", "smtp"].includes(mailTransport) ||
    !["local", "s3"].includes(storageMode)
  )
    throw new Error("Invalid adapter mode");
  if (production) {
    if (!origin.startsWith("https://"))
      throw new Error("Production PUBLIC_ORIGIN requires HTTPS");
    if (database.username === "postgres")
      throw new Error("DATABASE_URL cannot use the database administrator");
    if (database.searchParams.get("sslmode") !== "verify-full")
      throw new Error("Production DATABASE_URL requires sslmode=verify-full");
    if (mailTransport !== "smtp" || !env.SMTP_URL || !env.MAIL_FROM)
      throw new Error("Production SMTP transport is required");
    if (
      storageMode !== "s3" ||
      !env.S3_BUCKET ||
      !env.S3_REGION ||
      !env.SCAN_COMMAND
    )
      throw new Error("Production private storage and scanner are required");
  }
  let deliveryRecovery: RuntimeConfig["deliveryRecovery"];
  const recoveryBucket = env.DELIVERY_RECOVERY_BUCKET;
  const recoveryRegion = env.DELIVERY_RECOVERY_REGION;
  const recoveryKey = env.DELIVERY_RECOVERY_ACCESS_KEY_ID;
  const recoverySecret = env.DELIVERY_RECOVERY_SECRET_ACCESS_KEY;
  const recoveryEndpoint = env.DELIVERY_RECOVERY_ENDPOINT;
  if (recoveryBucket || recoveryRegion || recoveryKey || recoverySecret || recoveryEndpoint) {
    if (!recoveryBucket || !recoveryRegion || !recoveryKey || !recoverySecret ||
        recoveryBucket === env.S3_BUCKET || recoveryKey === env.S3_ACCESS_KEY_ID ||
        recoverySecret === env.S3_SECRET_ACCESS_KEY) {
      throw new Error("Delivery recovery requires a separate bucket and dedicated credentials");
    }
    if (recoveryEndpoint) {
      const endpoint = URL.parse(recoveryEndpoint);
      if (!endpoint || endpoint.protocol !== "https:" || endpoint.username || endpoint.password ||
          endpoint.pathname !== "/" || endpoint.search || endpoint.hash) {
        throw new Error("DELIVERY_RECOVERY_ENDPOINT must be an HTTPS origin");
      }
    }
    deliveryRecovery = { bucket: recoveryBucket, region: recoveryRegion, key: recoveryKey,
      secret: recoverySecret, endpoint: recoveryEndpoint };
  }
  let supabase: RuntimeConfig["supabase"];
  if (processKind === "api" && (production || env.SUPABASE_URL || env.SUPABASE_PUBLISHABLE_KEY || env.DOFIDA_SESSION_BRIDGE_SECRET)) {
    let url: URL;
    try {
      url = new URL(env.SUPABASE_URL ?? "");
    } catch {
      throw new Error("SUPABASE_URL must be the project HTTPS origin");
    }
    if ((url.protocol !== "https:" && !(env.NODE_ENV === "test" && url.protocol === "http:" && url.hostname === "127.0.0.1")) ||
        url.pathname !== "/" || url.username || url.password || url.search || url.hash)
      throw new Error("SUPABASE_URL must be the project HTTPS origin");
    if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(env.SUPABASE_PUBLISHABLE_KEY ?? ""))
      throw new Error("SUPABASE_PUBLISHABLE_KEY must be a Supabase publishable key");
    if (!/^[a-f0-9]{64}$/i.test(env.DOFIDA_SESSION_BRIDGE_SECRET ?? ""))
      throw new Error("DOFIDA_SESSION_BRIDGE_SECRET requires 32 random bytes encoded as hex");
    supabase = { issuer: url.origin + "/auth/v1", key: env.SUPABASE_PUBLISHABLE_KEY!, bridgeSecret: env.DOFIDA_SESSION_BRIDGE_SECRET! };
  }
  return {
    production,
    supabase,
    databaseUrl: env.DATABASE_URL,
    databasePoolMax,
    secret: env.TOKEN_SECRET,
    envelopeKey: env.ENVELOPE_KEY,
    origin,
    host: env.HOST ?? "127.0.0.1",
    port,
    mailTransport: mailTransport as "local" | "smtp",
    smtpUrl: env.SMTP_URL,
    mailFrom: env.MAIL_FROM,
    storageMode: storageMode as "local" | "s3",
    deliveryRecovery,
    s3: {
      endpoint: env.S3_ENDPOINT,
      region: env.S3_REGION,
      bucket: env.S3_BUCKET,
      key: env.S3_ACCESS_KEY_ID,
      secret: env.S3_SECRET_ACCESS_KEY,
    },
    razorpay: {
      key: env.RAZORPAY_KEY_ID,
      secret: env.RAZORPAY_KEY_SECRET,
      webhookSecret: env.RAZORPAY_WEBHOOK_SECRET,
      accountId: env.RAZORPAY_ACCOUNT_ID,
    },
    cashfree: {
      webhookSecret: env.CASHFREE_WEBHOOK_SECRET,
      sandboxClientId: production ? undefined : env.CASHFREE_SANDBOX_CLIENT_ID,
      sandboxSecret: production ? undefined : env.CASHFREE_SANDBOX_SECRET,
    },
    localBriefDrafting: env.DOFIDA_LOCAL_BRIEF_DRAFTS === "1",
    oidc: {
      issuer: env.OIDC_ISSUER,
      clientId: env.OIDC_CLIENT_ID,
      secret: env.OIDC_CLIENT_SECRET,
    },
    scanCommand: env.SCAN_COMMAND,
    storageRoot:env.STORAGE_ROOT,
    mailRoot:env.MAIL_ROOT,
    ffmpegCommand:env.FFMPEG_COMMAND,
    ffprobeCommand:env.FFPROBE_COMMAND,
  };
}
const sensitive =
  /cookie|authorization|token|secret|password|proof|otp|^code$|signature|signed.?url|^body$|checkout.?session|payment.?session|customer.?phone/i;
export function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        sensitive.test(key) ? "[REDACTED]" : redact(item),
      ]),
    );
  if (
    typeof value === "string" &&
    /X-Amz-|[?&](token|code|signature)=/i.test(value)
  )
    return "[REDACTED]";
  return value;
}
export function minorAmount(value: unknown): bigint {
  if (typeof value !== "string" || !/^(0|[1-9][0-9]{0,18})$/.test(value))
    throw new Error("Amount must be a nonnegative minor-unit decimal string");
  const amount = BigInt(value);
  if (amount > 9223372036854775807n)
    throw new Error("Amount exceeds database range");
  return amount;
}
