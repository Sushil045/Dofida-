import type { NextRequest } from "next/server";
import { failure, sessionConfig, unavailable } from "../../../../../session-proxy";

// Local storage mode only: the API returns this path for upload bytes (S3 mode uploads straight to a signed URL).
// The upload grant in Authorization is a short-lived capability that the API verifies against the file checksum.
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const config = sessionConfig();
  if (!config) return unavailable();
  if (request.headers.get("sec-fetch-site") === "cross-site") return failure(403, "ORIGIN_REJECTED", "Origin is not allowed");
  const { id } = await params;
  const grant = request.headers.get("authorization");
  if (!/^[a-f0-9-]{36}$/i.test(id) || !grant || grant.length > 200 || !grant.startsWith("Bearer "))
    return failure(404, "NOT_FOUND", "Upload not found");
  const length = Number(request.headers.get("content-length"));
  if (!(length > 0 && length <= 8 * 1024 * 1024)) return failure(413, "LOCAL_UPLOAD_LIMIT", "Files support up to 8 MiB");
  try {
    const response = await fetch(config.upstream + "/uploads/" + id + "/body", {
      method: "PUT", body: await request.arrayBuffer(), cache: "no-store", redirect: "error",
      headers: { authorization: grant, "content-type": "application/octet-stream" },
    });
    return new Response(response.body, { status: response.status, headers: { "content-type": "application/json", "cache-control": "private, no-store" } });
  } catch {
    return unavailable();
  }
}
