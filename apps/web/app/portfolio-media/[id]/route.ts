import { publicMediaId } from "../../../src/editorial";
import { fetchEditorial } from "../../editorial-data";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  const upstream = publicMediaId.test(id) ? await fetchEditorial(`/public-media/${id}/image`) : null;
  if (!upstream?.ok || upstream.headers.get("content-type")?.split(";")[0] !== "image/jpeg") {
    return new Response(null, { status: 404, headers });
  }
  return new Response(upstream.body, { headers: { ...headers, "Content-Type": "image/jpeg" } });
}
