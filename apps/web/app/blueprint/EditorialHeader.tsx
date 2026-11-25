"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import styles from "./home.module.css";

const links = [
  { label: "Work", href: "/blueprint/work", groups: [
    ["Featured project", "#featured"], ["Listing images & infographics", "#listing"],
    ["A+ Content", "#aplus"], ["Campaigns & brand design", "#campaign"],
  ] },
  { label: "Services", href: "/blueprint/services", groups: [
    ["Product visuals", "#service-graphics"], ["Motion & video", "#service-motion"],
    ["Listings & catalogs", "#service-listings"], ["Stores & websites", "#service-stores"],
    ["Marketing & growth", "#service-growth"], ["Commerce operations", "#service-operations"],
  ] },
  { label: "About", href: "/blueprint/about", groups: [
    ["Our approach", "#approach-title"], ["From brief to delivery", "#collaboration-title"],
  ] },
  { label: "Pricing", href: "/blueprint/pricing", groups: [
    ["Product visuals", "#pricing-visuals"], ["Motion & video", "#pricing-motion"],
    ["Listings & catalogs", "#pricing-listings"], ["Stores & websites", "#pricing-stores"],
    ["Marketing & growth", "#pricing-growth"], ["Commerce operations", "#pricing-operations"],
  ] },
];

export default function EditorialHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [active, setActive] = useState<string>();
  const header = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  function close() {
    setActive(undefined);
    setMenuOpen(false);
  }
  useEffect(() => {
    function dismiss(event: Event) {
      if (event.target instanceof Node && !header.current?.contains(event.target)) close();
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, []);
  return (
    <header ref={header} className={`${styles.frame} ${styles.header}`}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse" && !menuOpen && !header.current?.querySelector("."
          + styles.navPanel + ":focus-within")) setActive(undefined);
      }} onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        if (active) {
          setActive(undefined);
          header.current?.querySelector<HTMLElement>("#nav-label-" + active)?.focus();
        } else if (menuOpen) {
          close();
          menuButton.current?.focus();
        }
      }}>
        <a className={styles.logo} href="/blueprint" aria-label="Dofida home">Dofida.</a>
        <button ref={menuButton} type="button" className={styles.menuToggle} aria-expanded={menuOpen}
          aria-controls="home-nav" onClick={() => menuOpen ? close() : setMenuOpen(true)}>
          {menuOpen ? "Close" : "Menu"}<span className={styles.menuIcon} aria-hidden="true" />
        </button>
        <nav id="home-nav" aria-label="Main navigation" className={styles.nav} data-open={menuOpen}>
          <div className={styles.navLinks}>
            {links.map(({ label, href, groups }) => {
              const id = label.toLowerCase();
              const expanded = active === id;
              const current = pathname === href || pathname.startsWith(href + "/");
              return <div key={id} className={styles.navDisclosure}>
                <div className={styles.navPair}>
                  <a id={"nav-label-" + id} href={href} aria-current={current ? "page" : undefined}
                    aria-expanded={expanded} aria-controls={"nav-panel-" + id}
                    onPointerEnter={(event) => { if (event.pointerType === "mouse" && !menuOpen) setActive(id); }}
                    onKeyDown={(event) => {
                      if (event.key === "ArrowDown") {
                        event.preventDefault();
                        setActive(id);
                      }
                    }} onClick={close}>{label}</a>
                  <button id={"nav-trigger-" + id} type="button" className={styles.navTrigger}
                    aria-label={(expanded ? "Hide " : "Show ") + label + " sections"}
                    aria-expanded={expanded} aria-controls={"nav-panel-" + id}
                    onClick={() => setActive(expanded ? undefined : id)}>
                    {expanded ? "Hide sections" : "Show sections"}
                  </button>
                </div>
                <div id={"nav-panel-" + id} hidden={!expanded} className={styles.navPanel}>
                  <div className={styles.navDestinations}>{groups.map(([title, hash]) => (
                    <a key={hash} href={href + hash} onClick={close}>{title}</a>
                  ))}</div>
                </div>
              </div>;
            })}
          </div>
          <div className={styles.navActions}>
            <a className={styles.portalLink} href="/live" aria-current={pathname === "/live" ? "page" : undefined} onClick={close}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
                <path d="M3.5 9h17m-11 5h5" />
              </svg>
              Client portal
            </a>
            <a className={styles.button} href="/start" aria-current={pathname === "/start" ? "page" : undefined} onClick={close}>Start a project</a>
          </div>
        </nav>
      </header>
  );
}
