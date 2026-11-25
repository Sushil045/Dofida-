import type { MetadataRoute } from "next";
import { publicSiteOrigin } from "./seo";

export default function robots(): MetadataRoute.Robots {
  const origin = publicSiteOrigin();
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: origin ? new URL("/sitemap.xml", origin).href : undefined,
  };
}
