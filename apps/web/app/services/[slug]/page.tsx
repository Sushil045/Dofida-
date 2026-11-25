import { notFound } from "next/navigation";
import { catalogServices, getCatalogService } from "../../../src/service-catalog";
import { PublicSite } from "../../public-site";
import { publicMetadata, publicSiteOrigin } from "../../seo";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return catalogServices.map(({ id }) => ({ slug: id }));
}

export async function generateMetadata({ params }: Props) {
  const service = getCatalogService((await params).slug);
  if (!service) notFound();
  const descriptions: Partial<Record<typeof service.id, string>> = {
    "listing-images": "Product listing image design for Amazon, other marketplaces and ecommerce stores. Scope main images, feature infographics and lifestyle compositions.",
    "a-plus": "Amazon A+ Content design for product detail pages. Plan A+ modules, feature infographics and supporting product graphics with Dofida.",
    "product-films": "Ecommerce product videos and animated explainers. Scope product showcases, feature demonstrations and internal component visualizations.",
  };
  return publicMetadata(`/services/${service.id}`, service.title,
    descriptions[service.id] ?? `Explore Dofida’s ${service.title.toLowerCase()} service for ecommerce. Deliverables include ${service.outputs.slice(0, 3).join(", ")}.`);
}

export default async function ServicePage({ params }: Props) {
  const service = getCatalogService((await params).slug);
  if (!service) notFound();
  const origin = publicSiteOrigin();
  const breadcrumb = origin && {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { name: "Home", path: "/" },
      { name: "Services", path: "/services" },
      { name: service.title, path: `/services/${service.id}` },
    ].map(({ name, path }, index) => ({
      "@type": "ListItem", position: index + 1, name, item: new URL(path, origin).href,
    })),
  };
  return <>
    {breadcrumb && <script type="application/ld+json" dangerouslySetInnerHTML={{
      __html: JSON.stringify(breadcrumb).replace(/</g, "\\u003c"),
    }} />}
    <PublicSite route={{ kind: "service", serviceId: service.id }} />
  </>;
}
