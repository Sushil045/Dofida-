import Blueprint from "./blueprint/Blueprint";
import PixelOpening from "./blueprint/PixelOpening";
import "./blueprint/home-utilities.css";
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
    <Blueprint />
    <PixelOpening />
  </>;
}
