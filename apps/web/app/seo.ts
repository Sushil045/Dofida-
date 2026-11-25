import type { Metadata } from "next";

export function publicSiteOrigin(): URL | undefined {
  try {
    const url = new URL(process.env.DOFIDA_SITE_ORIGIN ?? "");
    if (url.protocol === "https:" && !url.username && !url.password &&
      url.pathname === "/" && !url.search && !url.hash) return url;
  } catch {
    // An unconfigured preview has no public canonical host.
  }
}

export function publicMetadata(path: string, title: string, description: string): Metadata {
  const origin = publicSiteOrigin();
  const url = origin ? new URL(path, origin).href : undefined;
  const images = origin ? [new URL("/assets/product-study.webp", origin).href] : undefined;
  return {
    title,
    description,
    alternates: url ? { canonical: url } : undefined,
    openGraph: { title, description, url, siteName: "Dofida", images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
