import { fileURLToPath } from "node:url";

export default {
  typescript: { tsconfigPath: "tsconfig.next.json" },
  turbopack: { root: fileURLToPath(new URL(".", import.meta.url)) },
  poweredByHeader: false,
  async redirects() {
    // The rebuilt pages moved from /blueprint/* to clean public URLs on 2026-12-07. /blueprint/orbit stays as a reference.
    return [
      { source: "/blueprint", destination: "/", permanent: true },
      { source: "/blueprint/:page(services|about|pricing)", destination: "/:page", permanent: true },
      // Work section removed 2026-12-13: send old links home.
      { source: "/work/:path*", destination: "/", permanent: true },
      { source: "/blueprint/work/:path*", destination: "/", permanent: true },
    ];
  },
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
        // Private routes below override this with no-referrer (later matching entries win).
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "Strict-Transport-Security", value: "max-age=31536000" },
      ] },
      ...["/live", "/api/session/:path*", "/api/business/:path*", "/api/downloads/:path*"]
        .map(source => ({ source, headers })),
    ];
  },
};
