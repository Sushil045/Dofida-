import type { Metadata } from "next";
import Blueprint from "./Blueprint";
import PixelOpening from "./PixelOpening";
import "./home-utilities.css";
import { publicSiteOrigin } from "../seo";

const canonical = publicSiteOrigin()?.href;

export const metadata: Metadata = {
  title: "Graphic design for ecommerce",
  description: "Listing images, campaign graphics and product visuals for ecommerce brands.",
  robots: { index: false, follow: false },
  ...(canonical && { alternates: { canonical } }),
};

export default function BlueprintPage() {
  return <><Blueprint /><PixelOpening /></>;
}

