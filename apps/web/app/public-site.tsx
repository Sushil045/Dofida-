"use client";

import StudioShell from "./blueprint/StudioShell";
import type { Route } from "../src/domain";
import type { PublishedEditorial } from "../src/editorial";
import { CatalogDetail, CatalogDirectory } from "../src/CatalogDirectory";
import { EditorialDetail, EditorialListing } from "../src/EditorialViews";
import { PublicInfo } from "../src/PublicInfo";
import { processSteps } from "../src/process-steps";

// FR01-03: the previous single-file frontend (src/App.tsx) is retired; these routes render directly in the new shell.
export function PublicSite({ route, entries, inquiryAvailable }: { route: Route; entries?: PublishedEditorial[]; inquiryAvailable?: boolean }) {
  return <StudioShell>{content(route, entries, inquiryAvailable)}</StudioShell>;
}

function content(route: Route, entries?: PublishedEditorial[], inquiryAvailable?: boolean) {
  if (route.kind === "service") return <CatalogDetail serviceId={route.serviceId} />;
  if (route.kind === "editorial") return <EditorialDetail item={route.item} section={route.section} />;
  if (route.kind !== "public") return <NotFound />;
  switch (route.page) {
    case "services": return <CatalogDirectory />;
    case "insights": return <EditorialListing section="insights" entries={entries ?? []} />;
    case "process": return <Process />;
    // These have their own rebuilt routes and never render here.
    case "work": case "start": case "about": return <NotFound />;
    default: return <PublicInfo page={route.page} inquiryAvailable={inquiryAvailable} />;
  }
}

function Process() {
  return <section className="process section frame" aria-labelledby="process-title">
    <div className="section-head">
      <h1 id="process-title">Creative freedom.<br />A clear process.</h1>
      <p>You bring the product.<br />We keep the journey clear.</p>
    </div>
    <ol className="process-grid">
      {processSteps.map(([title, copy], i) => <li key={title}><span>Step {i + 1}</span><h3>{title}</h3><p>{copy}</p></li>)}
    </ol>
    <nav className="process-next" aria-label="Next steps">
      <a href="/start">Start a project</a><a href="/live">Open the client portal</a>
    </nav>
  </section>;
}

function NotFound() {
  return <section className="not-found frame">
    <p className="context-label">404</p>
    <h1>This page could not be found.</h1>
    <p>It may have moved. Try the homepage or our services.</p>
    <p><a className="button primary" href="/">Go to the homepage</a> <a className="text-action" href="/services">See our services</a></p>
  </section>;
}
