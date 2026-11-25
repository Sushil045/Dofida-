import { useEffect, useRef, type RefObject } from "react";
export function CosmicCanvas({
  progress,
  paused,
  reduced,
  detail,
  onReady,
}: {
  progress: RefObject<number>;
  paused: boolean;
  reduced: boolean;
  detail: boolean;
  onReady:(ready:boolean)=>void;
}) {
  const host = useRef<HTMLDivElement>(null),
    control = useRef<{
      setPaused: (v: boolean) => void;
      dispose: () => void;
    } | null>(null),
    pausedRef = useRef(paused);
  pausedRef.current = paused;
  useEffect(() => {
    let cancelled = false,
      failed = false;
    const el = host.current!;
    const fallback = () => {
      if (cancelled) return;
      onReady(false);
      failed = true;
      el.dataset.rendered = "fallback";
      el.querySelector("canvas")?.remove();
      control.current?.dispose();
      control.current = null;
    };
    // Reduced-motion gets a static atmosphere immediately, without downloading Three.
    if (reduced || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.dataset.rendered = "reduced";
      onReady(false);
      return;
    }
    import("./scene")
      .then(async ({ mountScene }) => {
        if (cancelled) return;
        try {
          const scene = await mountScene(
            el,
            () => (detail ? 1 : progress.current),
            fallback,
          );
          if (cancelled || failed) scene.dispose();
          else {
            control.current = scene;
            scene.setPaused(pausedRef.current);
            onReady(true);
          }
        } catch {
          fallback();
        }
      })
      .catch(fallback);
    return () => {
      cancelled = true;
      control.current?.dispose();
      control.current = null;
    };
  }, [detail, onReady, progress, reduced]);
  useEffect(() => {
    control.current?.setPaused(paused);
  }, [paused]);
  return <div ref={host} className="cosmic" aria-hidden="true" />;
}
