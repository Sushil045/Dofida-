import { PublicSite } from "./public-site";
import { publicMetadata, publicSiteOrigin } from "./seo";

export const metadata = publicMetadata("/", "Ecommerce Graphic Design & Product Visuals",
  "Dofida creates product listing images, Amazon A+ Content, campaign graphics and product videos for online stores and marketplaces.");

export default function HomePage() {
  const origin = publicSiteOrigin();
  const organization = origin ? { "@context": "https://schema.org", "@type": "Organization", name: "Dofida", url: origin.href } : undefined;
  return <>
    {organization && <script type="application/ld+json" dangerouslySetInnerHTML={{
      __html: JSON.stringify(organization).replace(/</g, "\\u003c"),
    }} />}
    <PublicSite route={{ kind: "home" }} />
  </>;
}
