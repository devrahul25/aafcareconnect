import { useEffect, useRef } from "react";
import { animate, useReducedMotion } from "framer-motion";

const format = (value, decimals) =>
  value.toLocaleString("en-GB", { minimumFractionDigits: 0, maximumFractionDigits: decimals });

/** Counts from the last shown value to the new one. The real number is always in the page for screen readers. */
export default function CountUp({ value, suffix = "", decimals = 0 }) {
  const ref = useRef(null);
  const shown = useRef(0);
  const reduced = useReducedMotion();
  const isNumber = typeof value === "number";

  useEffect(() => {
    if (!isNumber || !ref.current) return undefined;
    if (reduced) {
      ref.current.textContent = format(value, decimals) + suffix;
      return undefined;
    }
    const controls = animate(shown.current, value, {
      duration: 0.9,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        shown.current = v;
        if (ref.current) ref.current.textContent = format(Math.round(v * 10 ** decimals) / 10 ** decimals, decimals) + suffix;
      },
    });
    return () => controls.stop();
  }, [value, suffix, decimals, isNumber, reduced]);

  if (!isNumber) return <span>—</span>;
  return (
    <>
      <span className="sr-only">{format(value, decimals) + suffix}</span>
      <span ref={ref} aria-hidden="true">{format(shown.current, decimals) + suffix}</span>
    </>
  );
}
