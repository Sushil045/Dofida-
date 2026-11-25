import type { NextRequest } from "next/server";
import { browserResponse, failure, jsonBody, sameOrigin, sessionConfig, unavailable, upstream } from "../../../session-proxy";

async function business(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const config = sessionConfig();
  if (!config) return unavailable();
  if (!sameOrigin(request, config)) return failure(403, "ORIGIN_REJECTED", "Origin is not allowed");
  const { path } = await params;
  // The API independently allows only registered user/staff routes on this channel.
  if (!path.length || path.length > 8 || path.some(part => !/^[A-Za-z0-9_-]{1,100}$/.test(part)) ||
    ["internal", "auth"].includes(path[0]!)) return failure(404, "NOT_FOUND", "Resource not found");
  const body = request.method !== "GET" ? await jsonBody(request) : undefined;
  if (body instanceof Response) return body;
  const tokenResponse = await upstream(request, config, "/internal/session/access", "GET");
  if (!tokenResponse.ok) return browserResponse(tokenResponse, config);
  let access: unknown;
  try { access = (await tokenResponse.json()).data?.access; }
  catch { return unavailable(); }
  if (typeof access !== "string" || !/^[A-Za-z0-9_.-]{1,8192}$/.test(access)) return unavailable();
  const response = await upstream(request, config, "/" + path.join("/") + request.nextUrl.search, request.method, body, access);
  return browserResponse(response, config);
}

export { business as GET, business as POST, business as PATCH, business as PUT, business as DELETE };

