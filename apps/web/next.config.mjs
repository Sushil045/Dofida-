import { fileURLToPath } from "node:url";

export default {
  typescript: { tsconfigPath: "tsconfig.next.json" },
  turbopack: { root: fileURLToPath(new URL(".", import.meta.url)) },
  async headers() {
    const headers = [
      { key: "Cache-Control", value: "private, no-store" },
      { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
      { key: "Referrer-Policy", value: "no-referrer" },
    ];
    return [
      { source: "/:path*", headers: [
        { key: "Content-Security-Policy", value: "base-uri 'self'; object-src 'none'; frame-ancestors 'none'" },
        { key: "X-Content-Type-Options", value: "nosniff" },
      ] },
      ...["/live", "/api/session/:path*", "/api/business/:path*", "/api/downloads/:path*"]
        .map(source => ({ source, headers })),
    ];
  },
};
