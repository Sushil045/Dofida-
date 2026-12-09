import { fetchPublicApi } from "../../public-api";

const respond = (data: object, status: number, extra?: HeadersInit) => {
  const headers = new Headers(extra);
  headers.set("Cache-Control", "no-store");
  return Response.json(data, { status, headers });
};

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const url = new URL(request.url);
  const host = request.headers.get("host");
  if (origin && origin !== (host ? `${url.protocol}//${host.toLowerCase()}` : url.origin)) {
    return respond({ error: "This inquiry must come from Dofida." }, 403);
  }
  if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") {
    return respond({ error: "Use the inquiry form to send your message." }, 415);
  }
  const reader = request.body?.getReader();
  if (!reader) return respond({ error: "Enter your email and message." }, 400);
  const decoder = new TextDecoder();
  let size = 0, body = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 256 * 1024) {
        await reader.cancel();
        return respond({ error: "This inquiry is too large." }, 413);
      }
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
  } catch {
    return respond({ error: "The inquiry could not be read." }, 400);
  } finally {
    reader.releaseLock();
  }

  const upstream = await fetchPublicApi("/enquiries", body);
  if (upstream?.ok) {
    try {
      if ((await upstream.json()).data?.accepted === true) return respond({ accepted: true }, 200);
    } catch {}
  }
  if (upstream?.status === 400) return respond({ error: "Check your email and message." }, 400);
  if (upstream?.status === 429) {
    const retry = upstream.headers.get("retry-after");
    return respond({ error: "Too many inquiries. Please try again later." }, 429,
      retry && /^\d+$/.test(retry) ? { "Retry-After": retry } : undefined);
  }
  return respond({ error: "We couldn’t confirm that your inquiry was received. Please try again later." }, 503);
}
