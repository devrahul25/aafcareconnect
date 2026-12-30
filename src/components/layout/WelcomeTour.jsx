import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { buildTourSteps } from "@/lib/tourContent";

const GAP = 14; // space between the highlighted element and the card
const EDGE = 12; // minimum space between the card and the screen edge
const PAD = 4; // space between the highlighted element and its outline

const findTarget = (name) => (name ? document.querySelector(`[data-tour="${name}"]`) : null);

/** Works out where the card goes: beside the target, else below, else above, else centred. */
function placeCard(rect, card) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const clamp = (value, max) => Math.max(EDGE, Math.min(value, max - EDGE));

  if (rect) {
    if (rect.right + GAP + card.width + EDGE <= vw) {
      return { left: rect.right + GAP, top: clamp(rect.top, vh - card.height) };
    }
    const left = clamp(rect.left, vw - card.width);
    if (rect.bottom + GAP + card.height + EDGE <= vh) return { left, top: rect.bottom + GAP };
    if (rect.top - GAP - card.height >= EDGE) return { left, top: rect.top - GAP - card.height };
  }
  return { left: Math.max(EDGE, (vw - card.width) / 2), top: Math.max(EDGE, (vh - card.height) / 2) };
}

/**
 * First-login tour. Mount it to start; `onClose` runs when it is finished or skipped.
 */
export default function WelcomeTour({ user, onClose, onStep }) {
  // Read the menu from the page so the tour always matches what this user can see
  const [steps] = useState(() =>
    buildTourSteps(
      user,
      [...document.querySelectorAll('[data-tour^="nav:"]')].map((el) => el.getAttribute("data-tour").slice(4))
    )
  );
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState(null);
  const [position, setPosition] = useState(null);
  const cardRef = useRef(null);
  const nextRef = useRef(null);

  const step = steps[index];
  const isLast = index === steps.length - 1;

  useEffect(() => onStep?.(step.target), [onStep, step.target]);

  const goBack = () => setIndex((i) => Math.max(0, i - 1));
  const goNext = () => (isLast ? onClose() : setIndex((i) => i + 1));

  // Follow the target: the dashboard loads late, and the page can scroll or resize
  useLayoutEffect(() => {
    let scrolled = false;
    const measure = () => {
      const el = findTarget(step.target);
      if (el && !scrolled) {
        el.scrollIntoView({ block: "nearest" });
        scrolled = true;
      }
      const box = el?.getBoundingClientRect();
      const next = box?.width
        ? { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height }
        : null;
      const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      setRect((prev) => (same(prev, next) ? prev : next));
      if (cardRef.current) {
        const placed = placeCard(next, {
          width: cardRef.current.offsetWidth,
          height: cardRef.current.offsetHeight,
        });
        setPosition((prev) => (same(prev, placed) ? prev : placed));
      }
    };

    measure();
    const timer = setInterval(measure, 200);
    window.addEventListener("resize", measure);
    return () => {
      clearInterval(timer);
      window.removeEventListener("resize", measure);
    };
  }, [step]);

  // Keep keyboard focus in the tour, and give it back afterwards
  useEffect(() => {
    const previous = document.activeElement;
    return () => previous?.focus?.();
  }, []);

  // The card is hidden until it has a position, and hidden elements can't take focus
  const isPlaced = position !== null;
  useEffect(() => {
    if (isPlaced) nextRef.current?.focus({ preventScroll: true });
  }, [index, isPlaced]);

  const onKeyDown = (e) => {
    if (e.key === "Escape") {
      onClose();
    } else if (e.key === "ArrowRight") {
      goNext();
    } else if (e.key === "ArrowLeft") {
      goBack();
    } else if (e.key === "Tab") {
      const buttons = [...cardRef.current.querySelectorAll("button")];
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  // Listen on the document so the keys work even if focus has left the card
  useEffect(() => {
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  });

  return createPortal(
    <div
      className={`fixed inset-0 z-[110] ${rect ? "" : "bg-slate-900/60"}`}
      onMouseDown={(e) => {
        // Clicking the backdrop must not take focus away from the tour
        if (!cardRef.current?.contains(e.target)) e.preventDefault();
      }}
    >
      {rect && (
        <div
          aria-hidden="true"
          className="absolute rounded-xl ring-2 ring-blue-400 pointer-events-none motion-safe:transition-all motion-safe:duration-200"
          style={{
            left: rect.left - PAD,
            top: rect.top - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
            boxShadow: "0 0 0 2px rgb(96 165 250), 0 0 0 9999px rgb(15 23 42 / 0.6)",
          }}
        />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-tour-title"
        aria-describedby="welcome-tour-text"
        className="absolute w-80 max-w-[calc(100vw-24px)] bg-white rounded-2xl shadow-2xl border border-slate-200 p-5"
        style={position || { visibility: "hidden" }}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="welcome-tour-title" className="font-heading font-bold text-base text-slate-900">
            {step.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tour"
            className="w-7 h-7 -mr-1.5 -mt-1 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex-shrink-0"
          >
            <X size={15} />
          </button>
        </div>
        <p id="welcome-tour-text" className="text-sm text-slate-600 leading-relaxed mt-1.5">
          {step.text}
        </p>

        <div className="flex items-center justify-between gap-2 mt-5">
          <span className="text-xs text-slate-500" aria-live="polite">
            {index + 1} of {steps.length}
          </span>
          <div className="flex items-center gap-2">
            {index === 0 ? (
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-3 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Skip tour
              </button>
            ) : (
              <button
                type="button"
                onClick={goBack}
                className="h-9 px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Back
              </button>
            )}
            <button
              ref={nextRef}
              type="button"
              onClick={goNext}
              className="h-9 px-4 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
            >
              {isLast ? "Finish" : index === 0 ? "Start tour" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
