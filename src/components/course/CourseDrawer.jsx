import { useEffect, useRef } from "react";

// Tailwind only sees complete class names, so each width has its own set
const INLINE_FROM = {
  lg: { panel: "lg:static lg:visible lg:transform-none lg:z-auto lg:max-w-none lg:shadow-none", backdrop: "lg:hidden" },
  xl: { panel: "xl:static xl:visible xl:transform-none xl:z-auto xl:max-w-none xl:shadow-none", backdrop: "xl:hidden" },
};

/** A side panel that sits in the page on wide screens and slides over it on narrower ones. */
export default function CourseDrawer({ side = "left", inlineFrom = "lg", open, onClose, label, className = "", children }) {
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const inline = INLINE_FROM[inlineFrom];
  const closedPosition = side === "left" ? "left-0 -translate-x-full" : "right-0 translate-x-full";
  const openPosition = side === "left" ? "left-0" : "right-0";

  useEffect(() => {
    if (!open) return undefined;
    const openedBy = document.activeElement;
    panelRef.current?.focus();
    const closeOnEscape = (e) => {
      if (e.key === "Escape") onCloseRef.current?.();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      openedBy?.focus?.();
    };
  }, [open]);

  return (
    <>
      {open && (
        <div aria-hidden="true" onClick={onClose} className={`fixed inset-0 z-40 bg-slate-900/60 animate-fade-in ${inline.backdrop}`} />
      )}
      <aside
        ref={panelRef}
        tabIndex={-1}
        aria-label={label}
        className={`fixed inset-y-0 z-50 h-full max-w-[88vw] flex-shrink-0 flex flex-col shadow-2xl outline-none duration-300 motion-reduce:transition-none ${
          // Shown at once when opening, so it can take focus; hidden only after it has slid away
          open ? `${openPosition} visible transition-transform` : `${closedPosition} invisible transition-[transform,visibility]`
        } ${inline.panel} ${className}`}
      >
        {children}
      </aside>
    </>
  );
}
