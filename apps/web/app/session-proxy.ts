import type { NextRequest } from "next/server";

export function sessionConfig() {
  const secret = process.env.DOFIDA_SESSION_BRIDGE_SECRET;
  if (!secret || !/^[a-f0-9]{64}$/i.test(secret)) return;
  try {
    const upstream = new URL(process.env.DOFIDA_PRIVATE_API_URL ?? "");
    const site = new URL(process.env.DOFIDA_SITE_ORIGIN ?? "");
    const validOrigin = (url: URL) => !url.username && !url.password && !url.search && !url.hash;
    const local = (url: URL) => url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
    // The local exception is explicit and cannot target a remote HTTP host.
    const secure = (url: URL) => url.protocol === "https:" ||
      (process.env.DOFIDA_LOCAL_AUTH_TEST === "1" && local(url));
    if (!validOrigin(upstream) || !validOrigin(site) || !secure(upstream) || !secure(site) ||
      upstream.pathname !== "/api/v1" || site.pathname !== "/") return;
    return { upstream: upstream.href, origin: site.origin, secret, secureCookies: site.protocol === "https:" };
  } catch {
    return;
  }
}
type Config = NonNullable<ReturnType<typeof sessionConfig>>;
const noStore = {
  "cache-control": "private, no-store",
  "referrer-policy": "no-referrer",
  "x-robots-tag": "noindex, nofollow, noarchive",
};

export function failure(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status, headers: noStore });
}
export const unavailable = () => failure(503, "AUTH_UNAVAILABLE", "Sign-in is temporarily unavailable");

export function sameOrigin(request: NextRequest, config: Config) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return false;
  if (request.method === "GET") return true;
  return request.headers.get("origin") === config.origin && request.headers.get("x-dofida-request") === "1";
}

export async function jsonBody(request: NextRequest) {
  if (!request.headers.get("content-type")?.startsWith("application/json") || !request.body)
    return failure(415, "INVALID_BODY", "Send a JSON request");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) break;
      bytes += next.value.byteLength;
      if (bytes > 256 * 1024) {
        await reader.cancel();
        return failure(413, "INVALID_BODY", "Request body is too large");
      }
      chunks.push(next.value);
    }
    return Buffer.concat(chunks).toString("utf8");
  } catch {
    return failure(400, "INVALID_BODY", "Invalid request body");
  }
}

const cookieNames = ["dofida_session", "dofida_csrf", "dofida_callback"];
function authHeaders(request: NextRequest, config: Config) {
  const prefix = config.secureCookies ? "__Host-" : "";
  const cookies = cookieNames.flatMap(base => {
    const name = prefix + base;
    const value = request.cookies.get(name)?.value;
    return value && /^[A-Za-z0-9_-]{43}$/.test(value) ? [name + "=" + value] : [];
  });
  const headers = new Headers({ "x-dofida-session-bridge": config.secret, "content-type": "application/json" });
  if (cookies.length) headers.set("cookie", cookies.join("; "));
  const csrf = request.headers.get("x-csrf-token");
  if (csrf && /^[A-Za-z0-9_-]{43}$/.test(csrf)) headers.set("x-csrf-token", csrf);
  return headers;
}

export async function upstream(request: NextRequest, config: Config, path: string, method: string,
  body?: string, access?: string) {
  const headers = authHeaders(request, config);
  if (access) {
    headers.set("authorization", "Bearer " + access);
    headers.set("x-dofida-proxy", "business");
    headers.set("origin", config.origin);
    const key = request.headers.get("idempotency-key");
    if (key && key.length <= 128) headers.set("idempotency-key", key);
  }
  try {
    return await fetch(config.upstream + path, {
      headers, method, body, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(12_000),
    });
  } catch {
    return unavailable();
  }
}

export async function downloadResponse(request: NextRequest, config: Config, ticket: string) {
  const headers = authHeaders(request, config);
  const range = request.headers.get("range");
  if (range) headers.set("range", range);
  try {
    const response = await fetch(config.upstream + "/downloads/" + ticket, {
      headers, cache: "no-store", redirect: "error", signal: request.signal,
    });
    if (!response.ok) return browserResponse(response, config);
    const output = new Headers({ ...noStore, "x-content-type-options": "nosniff" });
    for (const name of ["content-type", "content-length", "content-range", "content-disposition", "accept-ranges"]) {
      const value = response.headers.get(name);
      if (value) output.set(name, value);
    }
    return new Response(response.body, { status: response.status, headers: output });
  } catch {
    return unavailable();
  }
}

export function browserResponse(response: Response, config: Config, allowCookies = false) {
  const type = response.headers.get("content-type") ?? "";
  if (!type.startsWith("application/json")) return unavailable();
  const headers = new Headers({ ...noStore, "content-type": type, "x-content-type-options": "nosniff" });
  for (const name of ["retry-after", "x-request-id"]) {
    const value = response.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (allowCookies) appendCookies(headers, response, config);
  return new Response(response.body, { status: response.status, headers });
}

export function appendCookies(headers: Headers, response: Response, config: Config) {
  const names = cookieNames.map(base => (config.secureCookies ? "__Host-" : "") + base);
  for (const value of response.headers.getSetCookie()) {
    if (names.includes(value.split("=", 1)[0]!)) headers.append("set-cookie", value);
  }
}

