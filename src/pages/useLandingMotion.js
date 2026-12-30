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
        .from(".lp-disc", { scale: 0, duration: 1.1, ease: "back.out(1.4)" }, 0.1)
        .from(".lp-hero-copy > p, .lp-actions", { y: 24, autoAlpha: 0, duration: 0.7, stagger: 0.12 }, 0.45)
        .from(".lp-player", { y: 70, autoAlpha: 0, rotation: 3, duration: 0.9 }, 0.3)
        .from('[data-hero="bar"]', { scaleX: 0, duration: 1.5, ease: "power1.inOut" }, 0.9)
        .from('[data-hero="lesson"]', { x: -14, autoAlpha: 0, duration: 0.4, stagger: 0.42 }, 1.05)
        .from(".lp-cert", { y: 130, rotation: 11, autoAlpha: 0, duration: 0.9, ease: "back.out(1.3)" }, 1.9)
        .from(".lp-seal", { scale: 2.4, rotation: -50, autoAlpha: 0, duration: 0.45, ease: "power4.in" }, 2.45)
        .to(".lp-cert", { y: 5, duration: 0.08, yoyo: true, repeat: 1, ease: "none" }, 2.9)
        .from(".lp-top nav a, .lp-top-cta", { y: -14, autoAlpha: 0, duration: 0.5, stagger: 0.05, clearProps: "all" }, 0.2)
        .from(".lp-doors a", { y: 26, autoAlpha: 0, duration: 0.6, stagger: 0.08 }, 0.7);

      // Leaving the hero, its layers move apart
      const heroScroll = { trigger: ".lp-hero", start: "top top", end: "bottom top", scrub: 0.5 };
      gsap.to(".lp-disc", { yPercent: 28, ease: "none", scrollTrigger: heroScroll });
      gsap.to(".lp-cert", { yPercent: -16, ease: "none", scrollTrigger: { ...heroScroll } });

      gsap.to(".lp-progress", {
        scaleX: 1,
        ease: "none",
        scrollTrigger: { start: 0, end: "max", scrub: 0.2 },
      });

      // Every section heading rises line by line, as the headline does
      gsap.utils.toArray(".lp h2").forEach((heading) => {
        SplitText.create(heading, {
          type: "lines",
          mask: "lines",
          linesClass: "lp-line",
          autoSplit: true,
          onSplit: (self) =>
            gsap.from(self.lines, {
              yPercent: 110,
              duration: 0.8,
              stagger: 0.09,
              ease: "power4.out",
              scrollTrigger: { trigger: heading, start: "top 88%", once: true },
            }),
        });
      });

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

      // Courses: each rule draws across, then the row's words and photo follow it
      gsap.utils.toArray(".lp-courses li").forEach((row) => {
        gsap.from(row, {
          "--rule": 0,
          duration: 1,
          ease: "power3.inOut",
          scrollTrigger: { trigger: row, start: "top 88%", once: true },
        });
        gsap
          .timeline({ defaults: { ease: "power3.out" }, scrollTrigger: { trigger: row, start: "top 88%", once: true } })
          .from(row.querySelectorAll("h3, p"), { y: 30, autoAlpha: 0, duration: 0.7, stagger: 0.1, clearProps: "transform" }, 0.2)
          .from(row.querySelector(".lp-course-img"), { clipPath: "inset(0% 0% 0% 100%)", duration: 0.8, ease: "power3.inOut" }, 0.3);
      });

      // Agencies: progress comes in, then the statuses
      gsap
        .timeline({ scrollTrigger: { trigger: ".lp-team", start: "top 75%", once: true } })
        .from(".lp-team", { y: 50, autoAlpha: 0, duration: 0.7, ease: "power3.out" })
        .from(".lp-team .lp-bar i", { scaleX: 0, duration: 1.1, stagger: 0.12, ease: "power2.out" }, 0.25)
        .from(".lp-team-row strong", { autoAlpha: 0, x: -8, duration: 0.35, stagger: 0.12 }, 0.9)
        .from(".is-due strong", { scale: 0.6, duration: 0.6, ease: "back.out(3)" }, 1.2);

      // Recruitment: the photo opens and the text follows
      gsap
        .timeline({ scrollTrigger: { trigger: ".lp-recruit-grid", start: "top 70%", once: true } })
        .from(".lp-recruit img", { clipPath: "inset(0% 100% 0% 0%)", duration: 1, ease: "power3.inOut" })
        .from(".lp-recruit-who > h3, .lp-recruit-who > p", { y: 26, autoAlpha: 0, duration: 0.6, stagger: 0.1, ease: "power3.out" }, 0.2);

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

      // Buttons fill from the side the pointer came in
      const setOrigin = (event) => {
        const button = event.target.closest?.(".lp-btn");
        if (!button || button.contains(event.relatedTarget)) return;
        const box = button.getBoundingClientRect();
        button.style.setProperty("--x", `${event.clientX - box.left}px`);
        button.style.setProperty("--y", `${event.clientY - box.top}px`);
      };
      element.addEventListener("pointerover", setOrigin);
      element.addEventListener("pointerout", setOrigin);

      return () => {
        element?.removeEventListener("pointerover", setOrigin);
        element?.removeEventListener("pointerout", setOrigin);
        element?.classList.remove("has-motion");
        steps.forEach((step) => step.classList.remove("is-done"));
      };
    });

    // With a mouse, the hero's layers follow the pointer by different amounts
    mm.add("(prefers-reduced-motion: no-preference) and (hover: hover) and (min-width: 821px)", () => {
      const hero = root.current.querySelector(".lp-hero");
      const layers = [[".lp-disc", -26], [".lp-player", 10], [".lp-cert", 24]].map(([target, distance]) => ({
        distance,
        move: gsap.quickTo(target, "x", { duration: 0.7, ease: "power3.out" }),
      }));
      const follow = (event) => {
        const offset = event.clientX / window.innerWidth - 0.5;
        layers.forEach(({ move, distance }) => move(offset * distance));
      };
      hero.addEventListener("pointermove", follow);
      return () => hero.removeEventListener("pointermove", follow);
    });

    return () => mm.revert();
  }, [root]);
}
