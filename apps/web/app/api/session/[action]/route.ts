import type { NextRequest } from "next/server";
import { appendCookies, browserResponse, failure, jsonBody, sameOrigin, sessionConfig, unavailable, upstream } from "../../../session-proxy";

const actions = new Set(["sign-in", "tracking-sign-in", "sign-up", "recover", "refresh", "enroll", "challenge", "verify", "reset-password", "sign-out"]);
type Params = { params: Promise<{ action: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const config = sessionConfig();
  if (!config) return unavailable();
  const { action } = await params;
  if (action !== "callback" && !sameOrigin(request, config)) return failure(403, "ORIGIN_REJECTED", "Origin is not allowed");
  if (action === "status") return browserResponse(await upstream(request, config, "/internal/session/status", "GET"), config);
  if (action !== "callback") return failure(404, "NOT_FOUND", "Resource not found");
  const state = request.nextUrl.searchParams.get("state");
  const code = request.nextUrl.searchParams.get("code");
  const result = state && code && state.length === 43 && code.length <= 512
    ? await upstream(request, config, "/internal/session/callback", "POST", JSON.stringify({ state, code }))
    : undefined;
  const headers = new Headers({
    location: config.origin + "/live" + (result?.ok ? "?auth=link-used" : "?auth=link-invalid"),
    "cache-control": "private, no-store",
    "referrer-policy": "no-referrer",
  });
  if (result) {
    appendCookies(headers, result, config);
    await result.body?.cancel();
  }
  return new Response(null, { status: 303, headers });
}

export async function POST(request: NextRequest, { params }: Params) {
  const config = sessionConfig();
  if (!config) return unavailable();
  const { action } = await params;
  if (action !== "callback" && !sameOrigin(request, config)) return failure(403, "ORIGIN_REJECTED", "Origin is not allowed");
  if (!actions.has(action)) return failure(404, "NOT_FOUND", "Resource not found");
  const body = await jsonBody(request);
  if (typeof body !== "string") return body;
  return browserResponse(await upstream(request, config, "/internal/session/" + action, "POST", body), config, true);
}



