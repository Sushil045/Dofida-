"use client";

import { useEffect } from "react";

// Pointer-driven effects for any element that opts in:
//   data-magnetic  — leans toward the cursor (buttons)
//   data-tilt      — tilts in 3D with a moving sheen (images, cards)
//   data-spotlight — a soft light that follows the cursor (dark panels)
// Each effect only writes CSS variables; interactions.css turns them into motion.
export default function Interactions() {
  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let active: HTMLElement[] = [];

    function reset(element: HTMLElement) {
      element.style.removeProperty("--mx");
      element.style.removeProperty("--my");
      element.style.removeProperty("--rx");
      element.style.removeProperty("--ry");
      delete element.dataset.pointerInside;
    }

    function move(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      const target = event.target instanceof Element ? event.target : null;
      const hits = target ? [
        target.closest<HTMLElement>("[data-magnetic]"),
        target.closest<HTMLElement>("[data-tilt]"),
        target.closest<HTMLElement>("[data-spotlight]"),
      ].filter((element): element is HTMLElement => !!element) : [];
      for (const element of active) if (!hits.includes(element)) reset(element);
      active = hits;
      for (const element of hits) {
        const box = element.getBoundingClientRect();
        if (!box.width || !box.height) continue;
        const x = (event.clientX - box.left) / box.width;
        const y = (event.clientY - box.top) / box.height;
        element.dataset.pointerInside = "";
        element.style.setProperty("--sx", `${(x * 100).toFixed(1)}%`);
        element.style.setProperty("--sy", `${(y * 100).toFixed(1)}%`);
        if (reduce.matches) continue; // Light still follows; spatial movement stops.
        if (element.hasAttribute("data-magnetic")) {
          element.style.setProperty("--mx", `${((x - .5) * 10).toFixed(2)}px`);
          element.style.setProperty("--my", `${((y - .5) * 8).toFixed(2)}px`);
        }
        if (element.hasAttribute("data-tilt")) {
          element.style.setProperty("--rx", `${((.5 - y) * 6).toFixed(2)}deg`);
          element.style.setProperty("--ry", `${((x - .5) * 8).toFixed(2)}deg`);
        }
      }
    }

    function leave() {
      for (const element of active) reset(element);
      active = [];
    }

    document.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      document.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, []);
  return null;
}
