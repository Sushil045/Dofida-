"use client";

import { useEffect, useRef } from "react";
import styles from "./pixel-opening.module.css";

// Slash intro: three slanted bands (plain lavender to designed purple) cut across,
// then the wordmark docks into the header logo. Plays once per tab session.
export default function PixelOpening() {
  const overlay = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const layer = overlay.current;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (!layer || motion.matches || location.hash) return;

    const preview = new URLSearchParams(location.search).has("intro");
    const [entry] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    const pageWindow = window as Window & {
      navigation?: { activation?: { from?: { url?: string } } };
      dofidaInternalEntry?: boolean;
    };
    const previousUrl = pageWindow.navigation?.activation?.from?.url || document.referrer;
    const referrer = previousUrl ? new URL(previousUrl) : null;
    const internal = referrer?.origin === location.origin;
    // Only explicit previews from Home can override the internal-entry rule.
    if (entry?.type === "back_forward" || pageWindow.dofidaInternalEntry ||
        (internal && (referrer.pathname !== location.pathname || !preview))) return;
    const key = "dofida:pixel-opening";
    try {
      if (!preview && sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      if (!preview) return;
    }

    const mark = layer.querySelector("span")!;
    const bands = [...layer.querySelectorAll("i")];
    const logo = document.querySelector<HTMLElement>('header a[aria-label="Dofida home"]');
    const ease = "cubic-bezier(.76, 0, .24, 1)";
    const animations: Animation[] = [];
    const play = (target: Element, frames: Keyframe[], options: KeyframeAnimationOptions) => {
      const animation = target.animate(frames, { fill: "both", ...options });
      animations.push(animation);
      return animation;
    };

    // Dock target: the wordmark ends exactly on the header logo, in its own type.
    let dock = "translate(-50%, -50%)";
    if (logo) {
      const box = logo.getBoundingClientRect();
      const type = getComputedStyle(logo);
      Object.assign(mark.style, { fontFamily: type.fontFamily, fontWeight: type.fontWeight, fontSize: type.fontSize, letterSpacing: type.letterSpacing });
      layer.hidden = false;
      // offset sizes ignore the scale(1.6) transform, unlike getBoundingClientRect.
      // clientWidth leaves out the scrollbar, matching where left: 50% lands.
      dock = `translate(${box.left + box.width / 2 - layer.clientWidth / 2 - mark.offsetWidth / 2}px, ${box.top + box.height / 2 - layer.clientHeight / 2 - mark.offsetHeight / 2}px)`;
      logo.style.visibility = "hidden";
    }
    layer.hidden = false;

    let frame = 0;
    function stop() {
      cancelAnimationFrame(frame);
      animations.forEach((animation) => animation.cancel());
      layer!.hidden = true;
      mark.style.color = "";
      if (logo) logo.style.visibility = "";
    }

    // Timeline (ms): wordmark rises 0-200; bands cover by 780; wordmark docks 680-1060
    // under full cover; the dark band slides off 1060-1580.
    const centre = "translate(-50%, -50%) scale(1.6)";
    play(mark, [
      { transform: centre, clipPath: "inset(100% 0 0 0)", easing: "cubic-bezier(.22, 1, .36, 1)" },
      { transform: centre, clipPath: "inset(0 0 0 0)", offset: 200 / 1060 },
      { transform: centre, clipPath: "inset(0 0 0 0)", offset: 680 / 1060, easing: ease },
      { transform: `${dock} scale(1)`, clipPath: "inset(0 0 0 0)" },
    ], { duration: 1060 });
    bands.forEach((band, index) => play(band,
      [{ transform: "translateX(-135%) skewX(-14deg)" }, { transform: "translateX(0) skewX(-14deg)" }],
      { duration: 420, delay: 200 + index * 80, easing: ease }));
    // Once the darkest band covers everything, drop the cream and the lighter bands.
    play(layer, [{ backgroundColor: "#ebddd7" }, { backgroundColor: "transparent" }], { duration: 1, delay: 800 });
    bands.slice(0, -1).forEach((band) => play(band, [{ opacity: 1 }, { opacity: 0 }], { duration: 1, delay: 800 }));
    const last = bands.at(-1)!;
    const exit = play(last,
      [{ transform: "translateX(0) skewX(-14deg)" }, { transform: "translateX(135%) skewX(-14deg)" }],
      { duration: 520, delay: 1060, easing: ease, fill: "forwards" });
    exit.finished.then(stop, () => undefined);

    // Each frame, read which band is behind the wordmark: ink on cream, lavender or the page,
    // cream on the purple and dark bands. Exact at any screen size.
    const covers = (band: HTMLElement, x: number, y: number) => {
      const style = getComputedStyle(band);
      if (style.opacity === "0") return false;
      const local = new DOMMatrix()
        .translate(band.offsetLeft + band.offsetWidth / 2, band.offsetTop + band.offsetHeight / 2)
        .multiply(new DOMMatrix(style.transform))
        .translate(-band.offsetWidth / 2, -band.offsetHeight / 2)
        .inverse()
        .transformPoint({ x, y });
      return local.x >= 0 && local.x <= band.offsetWidth && local.y >= 0 && local.y <= band.offsetHeight;
    };
    function follow() {
      const box = mark.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      let top = -1;
      bands.forEach((band, index) => { if (covers(band, x, y)) top = index; });
      mark.style.color = top >= 1 ? "#f4eef8" : "#221b26";
      frame = requestAnimationFrame(follow);
    }
    frame = requestAnimationFrame(follow);

    motion.addEventListener("change", stop);
    window.addEventListener("pagehide", stop);
    window.addEventListener("resize", stop);
    return () => {
      stop();
      motion.removeEventListener("change", stop);
      window.removeEventListener("pagehide", stop);
      window.removeEventListener("resize", stop);
    };
  }, []);

  return (
    <div ref={overlay} className={styles.opening} hidden aria-hidden="true">
      <i /><i /><i />
      <span>Dofida.</span>
    </div>
  );
}
