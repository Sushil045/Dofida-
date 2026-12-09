import { notFound } from "next/navigation";
import { isPublicPage, publicPages } from "../../src/public-routes";
import { PublicSite } from "../public-site";
import { publicMetadata } from "../seo";

type Props = { params: Promise<{ page: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(publicPages).filter(page => page !== "work" && page !== "about" && page !== "services" && page !== "insights" && page !== "contact" && page !== "live" && page !== "start").map(page => ({ page }));
}

export async function generateMetadata({ params }: Props) {
  const { page } = await params;
  if (!isPublicPage(page)) notFound();
  const item = publicPages[page];
  const descriptions: Partial<Record<typeof page, string>> = {
    services: "Explore Dofida’s ecommerce services across product visuals, video, listings, storefronts, marketing and commerce operations.",
    about: "Meet Dofida, an India-based creative studio building product imagery, films and storefront graphics for brands selling online.",
    process: "See how Dofida takes ecommerce creative from brief through design, review and final handover.",
  };
  return {
    ...(descriptions[page] ? publicMetadata(`/${page}`, item.title, descriptions[page]) : { title: item.title }),
    ...("preview" in item && { robots: { index: false, follow: true } }),
  };
}

export default async function PublicPage({ params }: Props) {
  const { page } = await params;
  if (!isPublicPage(page)) notFound();
  return <PublicSite route={{ kind: "public", page }} />;
}
