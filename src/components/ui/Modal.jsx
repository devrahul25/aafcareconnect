import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Loader2, X } from "lucide-react";

/** A pop-up with a title, scrolling content and a fixed footer. Escape and a click outside close it. */
export default function Modal({ title, subtitle, onClose, busy = false, footer, wide = false, children }) {
  const titleId = useId();
  const panelRef = useRef(null);
  const latest = useRef({});
  latest.current = { onClose, busy };

  useEffect(() => {
    const opener = document.activeElement;
    panelRef.current?.focus();
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !latest.current.busy) latest.current.onClose();
      if (e.key !== "Tab") return;
      const items = [...panelRef.current.querySelectorAll("button:not(:disabled), input:not(:disabled), select, a[href]")];
      if (items.length === 0) return;
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === items[0] || document.activeElement === panelRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        items[0].focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      opener?.focus?.();
    };
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 animate-in fade-in duration-150 sm:p-4" onClick={() => !busy && onClose()}>
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[88vh] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl outline-none ${wide ? "max-w-2xl" : "max-w-md"}`}
      >
        <div className="flex items-start justify-between gap-4 px-5 pb-3 pt-5 sm:px-6">
          <div className="min-w-0">
            <h2 id={titleId} className="font-heading text-lg font-bold text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-slate-600">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Close" className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50">
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 sm:px-6">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-4 sm:px-6">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

const BUTTON = "inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-[background-color,transform] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50";
export const dialogButton = {
  plain: `${BUTTON} border border-slate-300 bg-white text-slate-700 hover:bg-slate-100`,
  primary: `${BUTTON} bg-blue-600 text-white hover:bg-blue-700`,
  danger: `${BUTTON} bg-red-600 text-white hover:bg-red-700`,
};

/** Asks before something is removed. `children` says what happens. */
export function ConfirmDialog({ title, confirmLabel, onConfirm, onClose, busy, children }) {
  return (
    <Modal
      title={title}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={dialogButton.plain}>Cancel</button>
          <button type="button" onClick={onConfirm} disabled={busy} className={dialogButton.danger}>
            {busy && <Loader2 size={15} className="animate-spin" />} {confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex gap-3 text-sm leading-relaxed text-slate-700">
        <AlertTriangle size={20} className="mt-0.5 flex-shrink-0 text-amber-600" />
        <div className="space-y-2">{children}</div>
      </div>
    </Modal>
  );
}
