"use client";

import { useEffect, useRef } from "react";
import m from "./services-menu.module.css";

const groups = [
  { title: "Create", links: [
    { id: "graphics", title: "Product visuals", description: "Listing images, A+ content, photography and 3D renders." },
    { id: "motion", title: "Motion & video", description: "Product films, explainers and brand animation." },
    { id: "listings", title: "Listings & catalogs", description: "Product copy, listing SEO and catalog organization." },
  ] },
  { title: "Build & grow", links: [
    { id: "stores", title: "Stores & websites", description: "Ecommerce storefront design and development." },
    { id: "growth", title: "Marketing & growth", description: "Campaign creative, digital marketing and growth support." },
    { id: "operations", title: "Commerce operations", description: "Fulfillment, logistics and customer-support services." },
  ] },
];

export default function ServicesDropdown({ className, panelClassName, onNavigate }: { className: string; panelClassName: string; onNavigate: () => void }) {
  const root = useRef<HTMLDetailsElement>(null);
  const close = () => { if (root.current) root.current.open = false; };
  const navigate = () => { close(); onNavigate(); };
  useEffect(() => {
    const outside = (event: Event) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) close();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("focusin", outside); };
  }, []);

  return <details name="blueprint-mega-menu" ref={root} className={className}>
    <summary>Services <span aria-hidden="true">⌄</span></summary>
    <div className={`${panelClassName} ${m.panel}`}>
      <div className={m.columns}>
        {groups.map(group => <div className={m.column} key={group.title}>
          <p className={m.groupTitle}>{group.title}</p>
          {group.links.map(link => <a className={m.serviceLink} key={link.id} href={`/blueprint/services#service-${link.id}`} onClick={navigate}>
            <span className={m.linkCopy}><strong>{link.title}</strong><span>{link.description}</span></span><span className={m.arrow} aria-hidden="true">↗</span>
          </a>)}
        </div>)}
        <div className={m.column}>
          <p className={m.groupTitle}>Explore</p>
          <a className={m.exploreLink} href="/blueprint/services" onClick={navigate}>All services <span aria-hidden="true">→</span></a>
          <a className={m.exploreLink} href="/blueprint/work" onClick={navigate}>Selected work <span aria-hidden="true">→</span></a>
          <a className={m.exploreLink} href="/process" onClick={navigate}>How we work <span aria-hidden="true">→</span></a>
        </div>
      </div>
      <aside className={m.feature}>
        <span className={m.featureLabel}>Product visuals & motion</span>
        <div className={m.featureArt} aria-hidden="true"><span>FORM.</span><span>FRAME.</span><span>MOTION.</span></div>
        <h2>Make every product worth a closer look.</h2>
        <p>A starting point for your next product story.</p>
        <a className={m.featureLink} href="/blueprint/services#service-graphics" onClick={navigate}>Explore product visuals <span aria-hidden="true">↗</span></a>
      </aside>
    </div>
  </details>;
}
