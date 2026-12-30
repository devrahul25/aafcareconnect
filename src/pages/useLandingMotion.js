import { useLayoutEffect } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(ScrollTrigger, SplitText);

/**
 * All home page animation. The page is complete without it: everything here animates
 * *from* a hidden state, so visitors who prefer reduced motion get the finished page.
 */
export function useLandingMotion(root) {
  useLayoutEffect(() => {
    const mm = gsap.matchMedia(root.current);

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const steps = gsap.utils.toArray(".lp-step");
      const rows = gsap.utils.toArray(".lp-record-row");

      // Hero: the headline rises, the course fills up, the certificate lands and is sealed
      SplitText.create(".lp-hero h1", {
        type: "lines",
        mask: "lines",
        linesClass: "lp-line",
        autoSplit: true,
        onSplit: (self) =>
          gsap.from(self.lines, { yPercent: 110, duration: 0.9, stagger: 0.1, ease: "power4.out" }),
      });

      gsap
        .timeline({ defaults: { ease: "power3.out" } })
        .from(".lp-hero-copy > p, .lp-actions", { y: 24, autoAlpha: 0, duration: 0.7, stagger: 0.12 }, 0.45)
        .from(".lp-player", { y: 70, autoAlpha: 0, rotation: 3, duration: 0.9 }, 0.3)
        .from('[data-hero="bar"]', { scaleX: 0, duration: 1.5, ease: "power1.inOut" }, 0.9)
        .from('[data-hero="lesson"]', { x: -14, autoAlpha: 0, duration: 0.4, stagger: 0.42 }, 1.05)
        .from(".lp-cert", { y: 130, rotation: 11, autoAlpha: 0, duration: 0.9, ease: "back.out(1.3)" }, 1.9)
        .from(".lp-seal", { scale: 2.4, rotation: -50, autoAlpha: 0, duration: 0.45, ease: "power4.in" }, 2.45)
        .to(".lp-cert", { y: 5, duration: 0.08, yoyo: true, repeat: 1, ease: "none" }, 2.9)
        .from(".lp-doors a", { y: 26, autoAlpha: 0, duration: 0.6, stagger: 0.08 }, 0.7);

      // How it works: the thread draws with the scroll and each step fills in the record
      gsap.from(".lp-thread i", {
        scaleY: 0,
        ease: "none",
        scrollTrigger: { trigger: ".lp-steps", start: "top 60%", end: "bottom 60%", scrub: 0.4 },
      });
      steps.forEach((step, i) => {
        gsap.from(rows[i].querySelector("strong"), {
          clipPath: "inset(0% 100% 0% 0%)",
          duration: 0.55,
          ease: "power2.out",
          scrollTrigger: { trigger: step, start: "top 60%", toggleActions: "play none none reverse" },
        });
        ScrollTrigger.create({
          trigger: step,
          start: "top 60%",
          onEnter: () => step.classList.add("is-done"),
          onLeaveBack: () => step.classList.remove("is-done"),
        });
      });
      root.current.classList.add("has-motion");

      // Courses: each rule draws across as its row arrives
      gsap.utils.toArray(".lp-courses li").forEach((row) => {
        gsap.from(row, {
          "--rule": 0,
          duration: 1,
          ease: "power3.inOut",
          scrollTrigger: { trigger: row, start: "top 88%", once: true },
        });
      });

      // Agencies: progress comes in, then the statuses
      gsap
        .timeline({ scrollTrigger: { trigger: ".lp-team", start: "top 75%", once: true } })
        .from(".lp-team", { y: 50, autoAlpha: 0, duration: 0.7, ease: "power3.out" })
        .from(".lp-team .lp-bar i", { scaleX: 0, duration: 1.1, stagger: 0.12, ease: "power2.out" }, 0.25)
        .from(".lp-team-row strong", { autoAlpha: 0, x: -8, duration: 0.35, stagger: 0.12 }, 0.9);

      // Certificate check: the seal turns with the scroll
      gsap.fromTo(
        ".lp-check-seal svg",
        { rotation: -70 },
        {
          rotation: 0,
          ease: "none",
          scrollTrigger: { trigger: ".lp-check", start: "top bottom", end: "center center", scrub: 0.5 },
        }
      );

      const element = root.current;
      return () => {
        element?.classList.remove("has-motion");
        steps.forEach((step) => step.classList.remove("is-done"));
      };
    });

    return () => mm.revert();
  }, [root]);
}
