import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { headers } from "next/headers";
import "../src/styles.css";
import "./case-transition.css";
import "./interactions.css";
import Interactions from "./Interactions";
import NavigationMotion from "./blueprint/NavigationMotion";

export const metadata: Metadata = {
  title: {
    default: "DOFIDA — Ecommerce, in a new light.",
    template: "%s — DOFIDA",
  },
  description: "Ecommerce graphic design, Amazon listing images, A+ content and 2D & 3D product films.",
};

export const viewport: Viewport = { themeColor: "#05030d" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en">
      <body><NavigationMotion nonce={nonce} /><Interactions />{children}</body>
    </html>
  );
}
