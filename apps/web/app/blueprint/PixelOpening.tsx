"use client";

import { useEffect, useRef } from "react";
import styles from "./pixel-opening.module.css";

export default function PixelOpening() {
  const overlay = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const layer = overlay.current;
    const surface = canvas.current;
    const context = surface?.getContext("2d");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (!layer || !surface || !context || motion.matches || location.hash) return;

    const choice = new URLSearchParams(location.search).get("pixels");
    const preview = choice === "scan" || choice === "diagonal" || choice === "center" || choice === "dissolve";
    const scan = choice !== "diagonal" && choice !== "center" && choice !== "dissolve";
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
    } catch {
      if (!preview) return;
    }

    const block = choice === "dissolve" ? 12 : 32;
    const columns = Math.ceil(innerWidth / (scan ? 68 : block));
    const rows = Math.ceil(innerHeight / (scan ? 19 : block));
    surface.width = columns;
    surface.height = rows;
    const steps = Array.from({ length: 40 }, () => new Path2D());
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < columns; x += 1) {
        const u = (x + .5) / columns;
        const v = (y + .5) / rows;
        const noise = ((x * 37 + y * 71 + x * y * 13) % 101) / 101;
        // Offset strips along an upward front to evoke a digital video cut.
        const scanOffset = ((Math.floor(x / 2) * 7 + Math.floor(y / 3) * 3) % 11) / 11;
        const order = scan ? (1 - v) * .84 + scanOffset * .12 + noise * .04
          : choice === "center" ? Math.hypot(u - .5, v - .5) * 1.24 + noise * .1
          : choice === "dissolve" ? noise * .72 + v * .28 : (u * .68 + v * .32) * .9 + noise * .1;
        steps[Math.floor(order * (steps.length - 1))].rect(x, y, 1, 1);
      }
    }

    context.fillStyle = "#ebddd7";
    context.fillRect(0, 0, columns, rows);
    context.globalCompositeOperation = "destination-out";
    let frame = 0;
    let cleared = 0;
    let start: number | undefined;
    layer.hidden = false;

    function stop() {
      cancelAnimationFrame(frame);
      layer!.hidden = true;
    }

    function draw(now: number) {
      if (start === undefined) {
        start = now;
        try { sessionStorage.setItem(key, "1"); } catch { /* Preview still plays. */ }
      }
      const elapsed = now - start;
      const progress = Math.max(0, Math.min(1, (elapsed - 260) / 1740));
      if (scan) {
        const eased = progress * progress * (3 - 2 * progress);
        const front = eased * (steps.length + 3);
        const fade = Math.min(1, progress / .46);
        layer!.style.setProperty("--wordmark-opacity", String(1 - fade * fade * (3 - 2 * fade)));
        context!.globalCompositeOperation = "source-over";
        context!.fillRect(0, 0, columns, rows);
        context!.globalCompositeOperation = "destination-out";
        for (let index = 0; index < Math.min(front, steps.length); index += 1) {
          context!.globalAlpha = Math.min(1, (front - index) / 3);
          context!.fill(steps[index]);
        }
        context!.globalAlpha = 1;
        if (progress === 1) stop();
        else frame = requestAnimationFrame(draw);
        return;
      }
      layer!.style.setProperty("--wordmark-opacity", String(1 - Math.min(1, progress * 3)));
      const target = Math.floor(progress * steps.length);
      while (cleared < target) context!.fill(steps[cleared++]);
      if (progress === 1) stop();
      else frame = requestAnimationFrame(draw);
    }

    frame = requestAnimationFrame(draw);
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
      <canvas ref={canvas} />
      <span>Dofida.</span>
    </div>
  );
}
