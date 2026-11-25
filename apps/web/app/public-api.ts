export async function fetchPublicApi(path: string, body?: string) {
  const configured = process.env.DOFIDA_PUBLIC_API_URL;
  if (!configured) return null;
  try {
    const base = new URL(configured);
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname);
    const local = base.protocol === "http:" && loopback && process.env.DOFIDA_LOCAL_PUBLIC_API_TEST === "1";
    if (!(base.protocol === "https:" || local) || base.username || base.password ||
      base.search || base.hash || base.pathname.replace(/\/$/, "") !== "/api/v1") return null;
    if (!path.startsWith("/") || path.startsWith("//")) return null;
    const target = new URL(base.origin + "/api/v1" + path);
    if (target.origin !== base.origin || !target.pathname.startsWith("/api/v1/") || target.hash) return null;
    return await fetch(target.href, {
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(3500),
      ...(body !== undefined && {
        method: "POST", headers: { "Content-Type": "application/json" }, body,
      }),
    });
  } catch {
    return null;
  }
}
