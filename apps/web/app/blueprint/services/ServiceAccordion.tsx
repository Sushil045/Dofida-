"use client";

import { useEffect, useRef, type ReactNode } from "react";

export default function ServiceAccordion({ children, className }: { children: ReactNode; className: string }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = root.current;
    if (!container) return;
    function keepHeadingVisible(event: Event) {
      const category = event.target;
      if (!(category instanceof HTMLDetailsElement) || category.parentElement !== container || !category.open) return;
      requestAnimationFrame(() => {
        const summary = category.querySelector("summary");
        if (category.open && summary && summary.getBoundingClientRect().top < 0) {
          category.scrollIntoView({ block: "start" });
        }
      });
    }

    function openLinkedCategory() {
      const id = window.location.hash.slice(1);
      const target = document.getElementById(id);
      const category = target?.closest("details");
      if (!target || !category || !root.current?.contains(category)) return;
      category.open = true;
      target.scrollIntoView({ block: "start" });
    }

    container.addEventListener("toggle", keepHeadingVisible, true);
    openLinkedCategory();
    window.addEventListener("hashchange", openLinkedCategory);
    return () => {
      container.removeEventListener("toggle", keepHeadingVisible, true);
      window.removeEventListener("hashchange", openLinkedCategory);
    };
  }, []);

  return (
    <div ref={root} className={className}>
      {children}
    </div>
  );
}
