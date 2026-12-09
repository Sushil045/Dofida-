import { betterAuth, type BetterAuthOptions } from "better-auth";
import { twoFactor } from "better-auth/plugins";
import type { Pool } from "pg";
import type { Database } from "./database.js";
import { digest } from "./crypto.js";
import { AppError } from "./errors.js";
import { rateLimit } from "./outbox.js";

export function createStagingAuth(config: {
  origin: string;
  secret: string;
  database: NonNullable<BetterAuthOptions["database"]>;
}) {
  const url = new URL(config.origin);
  if (url.origin !== config.origin || url.username || url.password ||
      (url.protocol !== "https:" && !(url.protocol === "http:" && url.hostname === "localhost"))) {
    throw new Error("Better Auth requires an HTTPS origin or localhost for staging tests");
  }
  if (!/^[0-9a-f]{64}$/i.test(config.secret)) {
    throw new Error("Better Auth requires a dedicated 32-byte hex secret");
  }
  return betterAuth({
    appName: "Dofida",
    baseURL: url.origin,
    secret: config.secret,
    database: config.database,
    emailAndPassword: { enabled: true, disableSignUp: true, requireEmailVerification: true, minPasswordLength: 12 },
    session: { cookieCache: { enabled: false } },
    plugins: [twoFactor()],
  });
}

export async function resolveStagingCustomer(
  auth: ReturnType<typeof createStagingAuth>,
  database: Pick<Pool, "query">,
  headers: Headers,
) {
  const session = await auth.api.getSession({
    headers,
    query: { disableCookieCache: true, disableRefresh: true },
  });
  if (!session?.user.emailVerified) return undefined;
  const { rows: [identity] } = await database.query<{ user_id: string }>(
    "SELECT user_id FROM studio.better_auth_customer($1, $2)",
    [session.user.id, session.user.email.toLowerCase()],
  );
  if (!identity) return undefined;
  return { userId: identity.user_id, providerSessionId: session.session.id };
}

export async function signInStagingTrackingCustomer(
  auth: ReturnType<typeof createStagingAuth>,
  database: Database,
  secret: string,
  input: { trackingId: string; password: string },
) {
  const { trackingId, password } = input;
  const denied = () => new AppError(401, "SIGN_IN_REQUIRED", "Check your tracking ID and password.");
  if (!/^DF-[1-9][0-9]{0,18}$/.test(trackingId) || !password || password.length > 256) throw denied();
  const limit = async (namespace: string, value: string) => {
    if (!(await rateLimit(database, digest(secret, `better-auth:${namespace}:${value}`), 8, 900))) {
      throw new AppError(429, "RATE_LIMITED", "Please try again later");
    }
  };
  await limit("tracking", trackingId);
  const { rows: [target] } = await database.pool.query<{ project_id: string; email: string }>(
    "SELECT * FROM studio.tracking_login_target($1)", [trackingId],
  );
  if (!target) throw denied();
  const email = target.email.toLowerCase();
  await limit("email", email);
  const response = await auth.api.signInEmail({ body: { email, password }, asResponse: true });
  if (response.status >= 500) throw new AppError(503, "AUTH_UNAVAILABLE", "Sign-in is temporarily unavailable");
  if (response.status === 429) throw new AppError(429, "RATE_LIMITED", "Please try again later");
  if (!response.ok) throw denied();
  const result = await response.json() as { twoFactorRedirect?: boolean };
  if (result.twoFactorRedirect) throw new AppError(403, "MFA_REQUIRED", "Complete authenticator verification to continue.");
  const cookies = response.headers.getSetCookie();
  const headers = new Headers({ cookie: cookies.map(cookie => cookie.split(";", 1)[0]).join("; ") });
  const customer = await resolveStagingCustomer(auth, database.pool, headers);
  const { rows: [current] } = await database.pool.query<{ project_id: string; email: string }>(
    "SELECT * FROM studio.tracking_login_target($1)", [trackingId],
  );
  if (!customer || !current || current.project_id !== target.project_id || current.email.toLowerCase() !== email) {
    await auth.api.signOut({ headers, asResponse: true });
    throw denied();
  }
  return { ...customer, projectId: target.project_id, cookies };
}
