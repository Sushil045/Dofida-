import { calculateScope } from "../../../src/catalog-scope";

const maxBodyBytes = 24_576;
const respond = (data: unknown, status = 200) => Response.json(data, {
  status,
  headers: { "Cache-Control": "no-store" },
});

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const requestUrl = new URL(request.url);
  // Next can normalize its internal URL to localhost. The HTTP Host is
  // the browser-visible authority and cannot be set by cross-origin fetch.
  const host = request.headers.get("host");
  const requestOrigin = host ? `${requestUrl.protocol}//${host.toLowerCase()}` : requestUrl.origin;
  if (origin && origin !== requestOrigin) {
    return respond({ error: "This scope request must come from Dofida." }, 403);
  }
  if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") {
    return respond({ error: "Send the scope as JSON." }, 415);
  }
  const reader = request.body?.getReader();
  if (!reader) return respond({ error: "Enter a scope to review." }, 400);
  const decoder = new TextDecoder();
  let size = 0;
  let body = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBodyBytes) {
        await reader.cancel();
        return respond({ error: "This scope is too large." }, 413);
      }
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
  } catch {
    return respond({ error: "The scope request could not be read." }, 400);
  } finally {
    reader.releaseLock();
  }
  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return respond({ error: "Enter a valid scope." }, 400);
  }
  try {
    return respond(calculateScope(payload));
  } catch (error) {
    return respond({ error: error instanceof Error ? error.message : "Check your scope." }, 422);
  }
}
