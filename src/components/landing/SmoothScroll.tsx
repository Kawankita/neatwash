"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

/**
 * Progressive enhancement for the public landing page:
 * - Lenis smooth scrolling driven by the GSAP ticker (single RAF driver).
 * - ScrollTrigger reveals for `[data-reveal]` elements.
 * - Fully disabled when the visitor prefers reduced motion.
 */
export function SmoothScroll() {
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let lenis: Lenis | null = null;
    let tick: ((time: number) => void) | null = null;
    let context: gsap.Context | null = null;

    if (!prefersReducedMotion) {
      lenis = new Lenis({ autoRaf: false, lerp: 0.1, smoothWheel: true });
      lenis.on("scroll", ScrollTrigger.update);
      tick = (time: number) => {
        lenis?.raf(time * 1000);
      };
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);

      context = gsap.context(() => {
        gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((element) => {
          gsap.fromTo(
            element,
            { y: 26, autoAlpha: 0 },
            {
              y: 0,
              autoAlpha: 1,
              duration: 0.7,
              ease: "power3.out",
              clearProps: "transform,opacity,visibility",
              scrollTrigger: {
                trigger: element,
                start: "top 90%",
                once: true,
              },
            },
          );
        });

        const arch = document.querySelector<HTMLElement>("[data-hero-arch]");
        if (arch) {
          gsap.to(arch, {
            yPercent: -4,
            ease: "none",
            scrollTrigger: {
              trigger: arch,
              start: "top center",
              end: "bottom top",
              scrub: 0.6,
            },
          });
        }
      });

      // Local images/fonts can shift layout after hydration.
      const refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 350);
      const onWindowLoad = () => ScrollTrigger.refresh();
      window.addEventListener("load", onWindowLoad);

      return () => {
        window.clearTimeout(refreshTimer);
        window.removeEventListener("load", onWindowLoad);
        context?.revert();
        if (tick) gsap.ticker.remove(tick);
        gsap.ticker.lagSmoothing(500, 33);
        lenis?.destroy();
      };
    }

    return undefined;
  }, []);

  return null;
}
