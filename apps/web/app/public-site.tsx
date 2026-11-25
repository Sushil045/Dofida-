"use client";

import StudioShell from "./blueprint/StudioShell";
import { App } from "../src/App";
import type { Route } from "../src/domain";
import type { PublishedEditorial } from "../src/editorial";

export function PublicSite({ route, entries, inquiryAvailable, liveAvailable, invalidAuthLink }: { route: Route; entries?: PublishedEditorial[]; inquiryAvailable?: boolean; liveAvailable?: boolean; invalidAuthLink?: boolean }) {
  const embedded = route.kind === "public" || route.kind === "service" || route.kind === "editorial";
  const content = <App embedded={embedded} route={route} publicRoutes entries={entries} inquiryAvailable={inquiryAvailable} liveAvailable={liveAvailable} invalidAuthLink={invalidAuthLink} />;
  return embedded ? <StudioShell>{content}</StudioShell> : content;
}
