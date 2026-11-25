import type { NextRequest } from "next/server";
import { downloadResponse, failure, sameOrigin, sessionConfig, unavailable } from "../../../session-proxy";

export async function GET(request: NextRequest, { params }: { params: Promise<{ ticket: string }> }) {
  const config = sessionConfig();
  if (!config) return unavailable();
  if (!sameOrigin(request, config)) return failure(403, "ORIGIN_REJECTED", "Origin is not allowed");
  const { ticket } = await params;
  if (!/^[A-Za-z0-9_-]{43}$/.test(ticket)) return failure(404, "NOT_FOUND", "File not found");
  return downloadResponse(request, config, ticket);
}
