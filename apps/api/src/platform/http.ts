import "reflect-metadata";
import { All, Controller, Inject, Module, Req, Res } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import type { RuntimeConfig } from "./config.js";
import { Database, type Actor } from "./database.js";
import { AppError, ensure, missing } from "./errors.js";
import { digest, safeEqual } from "./crypto.js";
import { rateLimit } from "./outbox.js";
import { SupabaseSessions } from "./supabase-session.js";

export type RouteAuth = "public" | "user" | "staff" | "webhook" | "capability" | "bridge";
export interface Context {
  config: RuntimeConfig;
  db: Database;
  actor?: Actor;
  req: Request;
  res: Response;
  params: Record<string, string>;
  requestId: string;
  key?: string;
}
type Route = {
  method: string;
  path: string;
  auth: RouteAuth;
  schema: z.ZodType;
  handler: (ctx: Context, data: any) => Promise<unknown>;
  regex: RegExp;
  names: string[];
};
const isUuidParameter = (name: string) => name === "id" || name.endsWith("Id");

const errorResponse = z.toJSONSchema(z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    requestId: z.uuid().optional(),
    fields: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
  }),
}), { target: "draft-2020-12" });

export class Registry {
  readonly routes: Route[] = [];
  readonly supabase?: SupabaseSessions;
  constructor(
    readonly config: RuntimeConfig,
    readonly db: Database,
  ) {
    if (config.production && !config.supabase) throw new Error("Supabase Auth is required in production");
    if (config.supabase) this.supabase = new SupabaseSessions(this);
  }
  add(
    method: string,
    path: string,
    auth: RouteAuth,
    schema: z.ZodType,
    handler: Route["handler"],
  ) {
    const names: string[] = [];
    const pattern = path
      .split("/")
      .map((piece) => {
        if (piece.startsWith(":")) {
          names.push(piece.slice(1));
          return "([^/]+)";
        }
        return piece.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      })
      .join("/");
    this.routes.push({
      method,
      path,
      auth,
      schema,
      handler,
      regex: new RegExp("^" + pattern + "/?$"),
      names,
    });
  }
  document(publicOnly = this.config.production) {
    const paths: Record<string, any> = {};
    for (const route of this.routes) {
      if (route.auth === "bridge" || (publicOnly && route.auth !== "public")) continue;
      const path = route.path.replace(/:([^/]+)/g, "{$1}");
      paths[path] ??= {};
      const signedWebhook = route.auth === "webhook";
      const upload = route.auth === "capability" && route.method === "PUT";
      const download = route.auth === "capability" && route.method === "GET";
      const session = route.auth === "user" || route.auth === "staff";
      const usesJsonBody = ["POST", "PUT", "PATCH", "DELETE"].includes(route.method);
      const jsonInput = usesJsonBody && !upload && !signedWebhook
        ? z.toJSONSchema(route.schema, { target: "draft-2020-12", io: "input" })
        : undefined;
      const errorStatuses = {
        "400": "Invalid request",
        "401": "Authentication or capability required",
        "403": "Forbidden",
        "404": "Resource unavailable",
        "409": "Conflict",
        "413": "Request body too large",
        "422": "Domain validation failed",
        "429": "Rate limited",
        "503": "Dependency unavailable",
      };
      paths[path][route.method.toLowerCase()] = {
        operationId:
          route.method + "_" + route.path.replace(/[^a-z0-9]/gi, "_"),
        parameters: route.names.map((name) => ({
          in: "path",
          name,
          required: true,
          schema: { type: "string", ...(isUuidParameter(name) ? { format: "uuid" } : {}) },
        })),
        "x-dofida-authorization": route.auth,
        security: session ? [this.supabase ? { session: [], providerBearer: [] } : { session: [] }]
          : upload ? [{ uploadCapability: [] }]
          : signedWebhook ? [route.path.endsWith("/cashfree")
            ? { cashfreeSignature: [], cashfreeTimestamp: [] }
            : { razorpaySignature: [] }]
          : [],
        ...(usesJsonBody
          ? {
              requestBody: {
                required: upload || signedWebhook || Boolean(jsonInput?.required?.length),
                content: {
                  [upload ? "application/octet-stream" : "application/json"]: {
                    schema: jsonInput ?? (upload ? { type: "string", format: "binary" } : {}),
                  },
                },
              },
            }
          : {}),
        responses: {
          "200": download ? {
            description: "Authorized file",
            content: { "application/octet-stream": { schema: { type: "string", format: "binary" } } },
          } : {
            description: "Successful response",
            content: {
              "application/json": {
                schema: route.path === "/openapi.json"
                  ? { type: "object", properties: { openapi: { type: "string" }, paths: { type: "object" } } }
                  : { type: "object", properties: { data: {} } },
              },
            },
          },
          ...(download || route.path === "/auth/oidc/start"
            ? { "302": { description: "Redirect" } }
            : {}),
          ...Object.fromEntries(Object.entries(errorStatuses).map(([status, description]) => [
            status, { description, content: { "application/json": { schema: errorResponse } } },
          ])),
        },
      };
    }
    return {
      openapi: "3.1.0",
      info: { title: "Creative services API", version: "0.1.0" },
      servers: [{ url: "/api/v1" }],
      components: {
        securitySchemes: publicOnly ? {} : {
          session: {
            type: "apiKey",
            in: "cookie",
            name: this.supabase ? (this.config.origin.startsWith("https:") ? "__Host-dofida_session" : "dofida_session") : "studio",
          },
          ...(this.supabase && { providerBearer: { type: "http", scheme: "bearer" } }),
          uploadCapability: { type: "http", scheme: "bearer" },
          razorpaySignature: { type: "apiKey", in: "header", name: "x-razorpay-signature" },
          cashfreeSignature: { type: "apiKey", in: "header", name: "x-webhook-signature" },
          cashfreeTimestamp: { type: "apiKey", in: "header", name: "x-webhook-timestamp" },
        },
      },
      paths,
    };
  }
}

async function authenticate(
  registry: Registry,
  req: Request,
): Promise<Actor | undefined> {
  const raw =
    req.cookies?.[registry.config.production ? "__Host-studio" : "studio"];
  if (typeof raw !== "string" || raw.length > 256) return;
  const result = await registry.db.pool.query(
    `SELECT s.*,u.role,u.disabled FROM studio.sessions s JOIN studio.users u ON s.user_id=u.id WHERE s.token_digest=$1 AND s.revoked_at IS NULL AND s.expires_at>now() AND NOT u.disabled AND s.last_seen_at>now()-(CASE WHEN u.role='customer' THEN interval '7 days' ELSE interval '30 minutes' END) AND (s.grant_id IS NULL OR studio.tracking_grant_active(s.grant_id))`,
    [digest(registry.config.secret, raw)],
  );
  const row = result.rows[0];
  if (!row) return;
  await registry.db.pool.query(
    "UPDATE studio.sessions SET last_seen_at=now() WHERE id=$1",
    [row.id],
  );
  return {
    id: row.user_id,
    role: row.role,
    mfa: row.mfa,
    sessionId: row.id,
    authenticatedAt: new Date(row.created_at),
    projectId: row.project_id ?? undefined,
    csrfDigest: row.csrf_digest,
  };
}

@Controller("api/v1")
class ApiController {
  constructor(@Inject("REGISTRY") private registry: Registry) {}
  @All("{*path}") async dispatch(@Req() req: Request, @Res() res: Response) {
    const requestId = randomUUID();
    res.setHeader("X-Request-Id", requestId);
    res.setHeader("Cache-Control", "private, no-store");
    try {
      const path = req.path.replace(/^\/api\/v1/, "") || "/";
      const route = this.registry.routes.find(
        (r) => r.method === req.method && r.regex.test(path),
      );
      if (route?.auth !== "public") {
        res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
        res.setHeader("Referrer-Policy", "no-referrer");
      }
      if (!route) throw missing();
      const supabase = this.registry.supabase;
      const protectedRoute = route.auth === "user" || route.auth === "staff";
      const webProxy = req.get("x-dofida-proxy") === "business";
      if (webProxy && (!supabase || !protectedRoute)) throw missing();
      if (route.auth === "bridge" || (supabase && protectedRoute)) {
        const key = this.registry.config.supabase?.bridgeSecret;
        const supplied = req.get("x-dofida-session-bridge") ?? "";
        ensure(key && safeEqual(key, supplied), 401, "AUTH_REQUIRED", "Sign in to continue");
      }
      const match = route.regex.exec(path)!;
      const params = Object.fromEntries(
        route.names.map((name, i) => [name, decodeURIComponent(match[i + 1]!)]),
      );
      for (const [name, value] of Object.entries(params))
        if (
          isUuidParameter(name) &&
          !z.uuid().safeParse(value).success
        )
          throw new AppError(400, "INVALID_ID", "Invalid resource identifier");
      const isHealth = path.startsWith("/health/");
      if (!isHealth) {
        const allowed = await rateLimit(
          this.registry.db,
          digest(this.registry.config.secret, (req.method==='GET'?'read:':'write:')+(req.ip ?? "unknown")),
          req.method === "GET" ? 120 : 30,
          60,
        );
        if (!allowed) {
          res.setHeader("Retry-After", "60");
          throw new AppError(429, "RATE_LIMITED", "Please try again later");
        }
      }
      const download = route.auth === "capability" && route.path === "/downloads/:ticket";
      const downloadActor = supabase && download ? await supabase.authorizeDownload(params.ticket!, req) : undefined;
      const actor = supabase
        ? (protectedRoute ? await supabase.authenticate(req) : downloadActor)
        : (isHealth || (route.auth === "capability" && !download) ? undefined : await authenticate(this.registry, req));
      if (route.auth === "user" || route.auth === "staff")
        ensure(actor, 401, "AUTH_REQUIRED", "Sign in to continue");
      if (route.auth === "staff")
        ensure(
          actor?.mfa && !actor.projectId && actor.role !== "customer",
          403,
          "FORBIDDEN",
          "Staff MFA is required",
        );
      if (
        !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
        route.auth !== "webhook" && route.auth !== 'capability'
      ) {
        ensure(
          !req.headers.origin ||
            req.headers.origin === this.registry.config.origin,
          403,
          "ORIGIN_REJECTED",
          "Origin is not allowed",
        );
        if (actor) {
          const csrf = req.headers["x-csrf-token"];
          ensure(
            typeof csrf === "string" &&
              safeEqual(
                digest(this.registry.config.secret, csrf),
                actor.csrfDigest,
              ),
            403,
            "CSRF_REJECTED",
            "CSRF verification failed",
          );
        }
      }
      const data = route.schema.parse(
        req.method === "GET" ? {} : (req.body ?? {}),
      );
      const result = await route.handler(
        {
          config: this.registry.config,
          db: this.registry.db,
          actor,
          req,
          res,
          params,
          requestId,
          key:
            typeof req.headers["idempotency-key"] === "string"
              ? req.headers["idempotency-key"]
              : undefined,
        },
        data,
      );
      if (!res.headersSent) res.status(200).json({ data: result });
    } catch (error) {
      if (res.headersSent) return;
      const pgCode=(error as {code?:string})?.code;
      if (!(error instanceof AppError) && ['23505','23503','23514','22P02','40001','40P01'].includes(pgCode??'')) {
        error=new AppError(pgCode==='23505'||pgCode==='40001'||pgCode==='40P01'?409:422,pgCode==='23505'?'RESOURCE_CONFLICT':pgCode==='40001'||pgCode==='40P01'?'RETRY_CONFLICT':'INVALID_REFERENCE',pgCode==='23505'?'A resource with those details already exists':pgCode==='40001'||pgCode==='40P01'?'The resource changed; retry the request':'The request conflicts with resource constraints');
      }
      if (error instanceof z.ZodError) {
        res
          .status(400)
          .json({
            error: {
              code: "VALIDATION_FAILED",
              message: "Invalid request",
              requestId,
              fields: error.issues.map((i) => ({
                path: i.path.join("."),
                message: i.message,
              })),
            },
          });
        return;
      }
      const status = error instanceof AppError ? error.status : 503,
        code = error instanceof AppError ? error.code : "SERVICE_UNAVAILABLE";
      if (!(error instanceof AppError))
        console.error(
          JSON.stringify({
            level: "error",
            requestId,
            event: "request_failed",
            errorType: error instanceof Error ? error.name : "unknown",
            databaseCode: (error as any)?.code,
            constraint: (error as any)?.constraint,
          }),
        );
      res
        .status(status)
        .json({
          error: {
            code,
            message:
              error instanceof AppError
                ? error.message
                : "The service is temporarily unavailable",
            requestId,
          },
        });
    }
  }
}

export async function createApplication(registry: Registry) {
  @Module({
    controllers: [ApiController],
    providers: [{ provide: "REGISTRY", useValue: registry }],
  })
  class RuntimeModule {}
  const app = await NestFactory.create(RuntimeModule, {
    bodyParser: false,
    logger: ["error", "warn"],
  });
  app.use(helmet());
  app.use(cookieParser());
  app.use(
    "/api/v1/webhooks",
    express.raw({ type: "application/json", limit: "1mb" }),
  );
  app.use('/api/v1/uploads',express.raw({type:'application/octet-stream',limit:'8mb'}));
  app.use(express.json({ limit: "256kb", strict: true }));
  app.enableCors({
    origin: registry.config.origin,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "X-CSRF-Token", "Idempotency-Key"],
  });
  app.use((error: any, _req: Request, res: Response, _next: NextFunction) =>
    res
      .status(error?.type === "entity.too.large" ? 413 : 400)
      .json({
        error: { code: "INVALID_BODY", message: "Invalid request body" },
      }),
  );
  await app.init();
  return app;
}

export function registerPlatformRoutes(registry: Registry) {
  registry.add("GET", "/health/live", "public", z.object({}), async () => ({
    status: "ok",
  }));
  registry.add("GET", "/health/ready", "public", z.object({}), async () => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        registry.db.pool.query("SELECT 1"),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("Readiness deadline exceeded")), 1500);
        }),
      ]);
    } catch {
      throw new AppError(503, "DATABASE_NOT_READY", "Service temporarily unavailable");
    } finally {
      clearTimeout(timer);
    }
    return { status: "ready" };
  });
  registry.add("GET", "/openapi.json", "public", z.object({}), async ({ res }) => {
    res.json(registry.document());
  });
}
