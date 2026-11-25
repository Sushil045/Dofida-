import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "../src/styles.css";

export const metadata: Metadata = {
  title: {
    default: "DOFIDA — Ecommerce, in a new light.",
    template: "%s — DOFIDA",
  },
  description: "Ecommerce graphic design, Amazon listing images, A+ content and 2D & 3D product films.",
};

export const viewport: Viewport = { themeColor: "#05030d" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
