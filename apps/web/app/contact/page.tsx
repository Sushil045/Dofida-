import { PublicSite } from "../public-site";
import { fetchPublicApi } from "../public-api";
import { publicMetadata } from "../seo";

export const dynamic = "force-dynamic";
export const metadata = publicMetadata("/contact", "Contact Dofida",
  "Get in touch about ecommerce product visuals, marketplace listings, video, storefront graphics or a custom project brief.");

export default async function ContactPage() {
  const response = await fetchPublicApi("/contact");
  return <PublicSite route={{ kind: "public", page: "contact" }} inquiryAvailable={response?.ok === true} />;
}
