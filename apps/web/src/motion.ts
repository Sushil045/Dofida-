import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
gsap.registerPlugin(ScrollTrigger);
export function useChoreography(home: boolean, off: boolean, filter: string) {
  const progress = useRef(0);
  useEffect(() => {
    if (!home) return;
    const hero = document.querySelector(".hero")!;
    const context = gsap.context(() => {
      ScrollTrigger.create({
        trigger: hero,
        start: "top top",
        end: "bottom top",
        onUpdate: (self) => {
          progress.current = self.progress;
        },
      });
      if (off || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.to(".wordmark", {
        yPercent: -12,
        scale: 0.94,
        ease: "none",
        scrollTrigger: {
          trigger: hero,
          start: "top top",
          end: "bottom top",
          scrub: 1,
        },
      });
      gsap.to(".hero-message", {
        y: 65,
        opacity: 0.2,
        ease: "none",
        scrollTrigger: {
          trigger: hero,
          start: "20% top",
          end: "bottom top",
          scrub: 1,
        },
      });
      gsap.utils.toArray<HTMLElement>(".reveal").forEach((el) => {
        gsap.from(el, {
          y: 24,
          opacity: 0,
          duration: 1.15,
          ease: "power2.out",
          scrollTrigger: { trigger: el, start: "top 94%", once: true },
        });
      });
    });
    ScrollTrigger.refresh();
    return () => {
      context.revert();
    };
  }, [home, off, filter]);
  return progress;
}
