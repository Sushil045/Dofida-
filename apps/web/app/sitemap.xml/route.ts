import { listEditorial } from "../editorial-data";
import { catalogServices } from "../../src/service-catalog";
import artwork from "../blueprint/work/collection.json";
import { publicSiteOrigin } from "../seo";

export const dynamic = "force-dynamic";

export async function GET() {
  const origin = publicSiteOrigin();
  if (!origin) return new Response("Public site origin is not configured.", {
    status: 503,
    headers: { "Cache-Control": "no-store" },
  });
  const insights = await listEditorial("insights");
  const paths = new Set([
    "/", "/services", "/work", "/about", "/pricing", "/process", "/contact", "/start", "/sample",
    ...catalogServices.map(service => `/services/${service.id}`),
    ...artwork.map(project => `/work/${project.slug}`),
    ...(insights.length ? ["/insights", ...insights.map(article => `/insights/${article.slug}`)] : []),
  ]);
  const locations = Array.from(paths, path => {
    const url = new URL(path, origin).href.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return `<url><loc>${url}</loc></url>`;
  });
  const xml = '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    locations.join("") + "</urlset>";
  return new Response(xml, {
    headers: { "Content-Type": "application/xml", "Cache-Control": "private, no-store" },
  });
}
