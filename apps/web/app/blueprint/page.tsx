import type { Metadata } from "next";
import Blueprint from "./Blueprint";
import PixelOpening from "./PixelOpening";
import "./home-utilities.css";

export const metadata: Metadata = {
  title: "Graphic design for ecommerce",
  description: "Listing images, campaign graphics and product visuals for ecommerce brands.",
  robots: { index: false, follow: false },
};

export default function BlueprintPage() {
  return <><Blueprint /><PixelOpening /></>;
}

