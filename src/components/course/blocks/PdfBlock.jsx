import { useState, useEffect, useRef, useCallback } from "react";
import {
  FileText,
  Download,
  ZoomIn,
  ZoomOut,
  CheckCircle2,
  Lock,
  Loader2,
  AlertTriangle,
  ChevronUp,
  ChevronDown,
  ArrowDown,
  ArrowUp,
} from "lucide-react";
import * as pdfjsLib from "pdfjs-dist";
import { resolveMediaUrl, isLegacyPlaceholderUrl } from "@/lib/chunkedUpload";

// Serve worker with a standard .js extension so Nginx always returns application/javascript MIME type
pdfjsLib.GlobalWorkerOptions.workerSrc = "/assets/pdf.worker.min.js";

const DEFAULT_ZOOM = 1.1;

function PdfPage({ pdfDoc, pageNumber, totalPages, scale, onRendered, registerRef }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    let renderTask = null;

    async function renderPage() {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled || !canvasRef.current) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const canvas = canvasRef.current;
        // At the starting zoom a page fills a narrow screen; zooming in then scrolls sideways
        const scroller = canvas.closest("[data-pdf-scroll]");
        const padding = 32;
        const fit = scroller
          ? Math.min(1, (scroller.clientWidth - padding) / page.getViewport({ scale: DEFAULT_ZOOM }).width)
          : 1;
        const viewport = page.getViewport({ scale: scale * fit });
        const ctx = canvas.getContext("2d");

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        renderTask = page.render({ canvasContext: ctx, viewport });
        await renderTask.promise;
        if (!cancelled && typeof onRendered === "function") {
          onRendered(pageNumber);
        }
      } catch (err) {
        if (err?.name !== "RenderingCancelledException") {
          console.error(`Failed to render PDF page ${pageNumber}:`, err);
          if (!cancelled && typeof onRendered === "function") {
            onRendered(pageNumber);
          }
        }
      }
    }

    renderPage();
    return () => {
      cancelled = true;
      if (renderTask && typeof renderTask.cancel === "function") {
        try {
          renderTask.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [pdfDoc, pageNumber, scale, onRendered]);

  return (
    <div
      ref={(el) => registerRef && registerRef(pageNumber, el)}
      className="flex flex-col items-center gap-1.5 w-max min-w-full"
    >
      <canvas
        ref={canvasRef}
        className="bg-white shadow-md rounded border border-slate-200"
      />
      {totalPages > 1 && (
        <span className="text-[11px] font-medium text-slate-500 bg-white/80 px-2 py-0.5 rounded-full border border-slate-200">
          Page {pageNumber} of {totalPages}
        </span>
      )}
    </div>
  );
}

export default function PdfBlock({
  url,
  title,
  isCompleted = false,
  requireFullScroll = true,
  heightClass = "h-[58vh] sm:h-[540px]",
  onDocumentComplete,
}) {
  const normalizedUrl = resolveMediaUrl(url);
  const scrollRef = useRef(null);
  const pageRefs = useRef({});
  const maxScrollPctRef = useRef(isCompleted ? 100 : 0);
  const completedFiredRef = useRef(Boolean(isCompleted));

  const [pdfDoc, setPdfDoc] = useState(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageInput, setPageInput] = useState("1");
  const [renderedCount, setRenderedCount] = useState(0);
  const [loading, setLoading] = useState(Boolean(normalizedUrl));
  const [error, setError] = useState("");
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [scrollPct, setScrollPct] = useState(isCompleted ? 100 : 0);
  const [readComplete, setReadComplete] = useState(Boolean(isCompleted));

  useEffect(() => {
    if (isCompleted) {
      setReadComplete(true);
      setScrollPct(100);
      maxScrollPctRef.current = 100;
      completedFiredRef.current = true;
    }
  }, [isCompleted]);

  useEffect(() => {
    setPageInput(String(currentPage));
  }, [currentPage]);

  const registerPageRef = useCallback((pageNumber, el) => {
    if (el) {
      pageRefs.current[pageNumber] = el;
    } else {
      delete pageRefs.current[pageNumber];
    }
  }, []);

  const markReadComplete = useCallback(() => {
    if (completedFiredRef.current) return;
    completedFiredRef.current = true;
    setReadComplete(true);
    setScrollPct(100);
    maxScrollPctRef.current = 100;
    if (typeof onDocumentComplete === "function") {
      onDocumentComplete();
    }
  }, [onDocumentComplete]);

  // Load PDF document via PDF.js (falls back to server proxy if external URL blocks CORS)
  useEffect(() => {
    if (!normalizedUrl) {
      setLoading(false);
      setPdfDoc(null);
      setNumPages(0);
      setCurrentPage(1);
      setError("");
      return undefined;
    }

    if (isLegacyPlaceholderUrl(normalizedUrl)) {
      setLoading(false);
      setPdfDoc(null);
      setError(
        "This PDF uses an old un-uploaded placeholder link (NoSuchBucket). Please re-upload the PDF file in Course Builder."
      );
      return undefined;
    }

    let cancelled = false;
    let activeTask = null;

    async function loadDocument() {
      setLoading(true);
      setError("");
      setRenderedCount(0);
      setCurrentPage(1);
      pageRefs.current = {};

      try {
        activeTask = pdfjsLib.getDocument({ url: normalizedUrl, withCredentials: false });
        const doc = await activeTask.promise;
        if (!cancelled) {
          setPdfDoc(doc);
          setNumPages(doc.numPages);
          setLoading(false);
        }
      } catch (directErr) {
        const isExternal = /^https?:\/\//i.test(normalizedUrl) && !normalizedUrl.includes("/api/v1/storage/");
        const fallbackUrl = isExternal
          ? `/api/v1/storage/proxy-pdf?url=${encodeURIComponent(normalizedUrl)}`
          : normalizedUrl;
        if (!cancelled) {
          try {
            const resp = await fetch(fallbackUrl);
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            const buf = await resp.arrayBuffer();
            if (cancelled) return;
            activeTask = pdfjsLib.getDocument({ data: new Uint8Array(buf) });
            const doc = await activeTask.promise;
            if (!cancelled) {
              setPdfDoc(doc);
              setNumPages(doc.numPages);
              setLoading(false);
              return;
            }
          } catch {
            // fall through to error state below
          }
        }
        if (!cancelled) {
          console.error("Failed to load PDF document:", directErr);
          setPdfDoc(null);
          setLoading(false);
          setError("Unable to load this PDF document. Please check that the file exists and is a valid PDF.");
        }
      }
    }

    loadDocument();

    return () => {
      cancelled = true;
      if (activeTask && typeof activeTask.destroy === "function") {
        activeTask.destroy().catch(() => {});
      }
    };
  }, [normalizedUrl]);

  const checkScrollProgress = useCallback(() => {
    const el = scrollRef.current;
    if (!el || !pdfDoc || numPages === 0 || renderedCount < numPages) return;

    // Update active page indicator based on scroll position
    const containerTop = el.getBoundingClientRect().top;
    const threshold = el.clientHeight * 0.35;
    let activePage = 1;
    for (let p = 1; p <= numPages; p++) {
      const pageEl = pageRefs.current[p];
      if (pageEl && pageEl.getBoundingClientRect().top - containerTop <= threshold) {
        activePage = p;
      }
    }
    setCurrentPage((prev) => (prev !== activePage ? activePage : prev));

    const totalScrollable = el.scrollHeight;
    const viewedBottom = el.scrollTop + el.clientHeight;
    const rawPct = totalScrollable > 0 ? Math.round((viewedBottom / totalScrollable) * 100) : 100;
    const clampedPct = Math.min(100, Math.max(0, rawPct));

    if (clampedPct > maxScrollPctRef.current) {
      maxScrollPctRef.current = clampedPct;
      setScrollPct(completedFiredRef.current ? 100 : Math.min(99, clampedPct));
    }

    if (viewedBottom >= totalScrollable - 24) {
      markReadComplete();
    }
  }, [pdfDoc, numPages, renderedCount, markReadComplete]);

  useEffect(() => {
    if (pdfDoc && numPages > 0 && renderedCount >= numPages) {
      const timer = setTimeout(checkScrollProgress, 120);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [pdfDoc, numPages, renderedCount, zoom, checkScrollProgress]);

  const handlePageRendered = useCallback(() => {
    setRenderedCount((prev) => prev + 1);
  }, []);

  const goToPage = useCallback((target) => {
    if (!scrollRef.current || numPages === 0) return;
    const clamped = Math.max(1, Math.min(numPages, target));
    const pageEl = pageRefs.current[clamped];
    if (pageEl) {
      const containerTop = scrollRef.current.getBoundingClientRect().top;
      const pageTop = pageEl.getBoundingClientRect().top;
      const targetScrollTop = scrollRef.current.scrollTop + (pageTop - containerTop) - 12;
      scrollRef.current.scrollTo({ top: Math.max(0, targetScrollTop), behavior: "smooth" });
      setCurrentPage(clamped);
    }
  }, [numPages]);

  const handleScrollStep = useCallback((direction) => {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.max(240, Math.round(el.clientHeight * 0.75));
    el.scrollBy({
      top: direction === "down" ? step : -step,
      behavior: "smooth",
    });
  }, []);

  const handlePageInputSubmit = (e) => {
    e.preventDefault();
    const parsed = parseInt(pageInput, 10);
    if (!isNaN(parsed)) {
      goToPage(parsed);
    } else {
      setPageInput(String(currentPage));
    }
  };

  const handleDownload = () => {
    if (!normalizedUrl) return;
    window.open(normalizedUrl, "_blank", "noopener,noreferrer");
  };

  const canScrollMore = Boolean(pdfDoc && !error && !loading && !readComplete);

  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm">
      {/* Header Toolbar */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 border-b border-slate-200 gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <FileText size={15} className="text-red-500 flex-shrink-0" />
          <span className="text-sm font-semibold text-slate-700 truncate">{title}</span>
          {numPages > 0 && (
            <span className="text-xs text-slate-400 font-medium whitespace-nowrap">
              ({numPages} {numPages === 1 ? "page" : "pages"})
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap sm:flex-shrink-0">
          {/* Page Navigation Controls */}
          {pdfDoc && numPages > 0 && (
            <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-1.5 py-0.5">
              <button
                type="button"
                onClick={() => goToPage(currentPage - 1)}
                disabled={currentPage <= 1}
                className="h-6 w-6 rounded text-slate-600 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
                title="Previous Page"
              >
                <ChevronUp size={14} />
              </button>
              <form onSubmit={handlePageInputSubmit} className="flex items-center gap-1 text-xs text-slate-600 font-medium px-1">
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Current page"
                  value={pageInput}
                  onChange={(e) => setPageInput(e.target.value)}
                  onBlur={handlePageInputSubmit}
                  className="w-8 h-5 text-center text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <span className="text-slate-400">/ {numPages}</span>
              </form>
              <button
                type="button"
                onClick={() => goToPage(currentPage + 1)}
                disabled={currentPage >= numPages}
                className="h-6 w-6 rounded text-slate-600 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
                title="Next Page"
              >
                <ChevronDown size={14} />
              </button>
            </div>
          )}

          {/* Zoom Controls */}
          {pdfDoc && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
                className="h-7 w-7 bg-white border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors"
                title="Zoom Out"
              >
                <ZoomOut size={13} />
              </button>
              <span className="text-xs font-semibold text-slate-600 w-11 text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
                className="h-7 w-7 bg-white border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors"
                title="Zoom In"
              >
                <ZoomIn size={13} />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleDownload}
            aria-label="Download PDF"
            disabled={!normalizedUrl || Boolean(error)}
            className="h-7 px-3 text-xs font-semibold bg-white border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-40 flex items-center gap-1.5 transition-colors"
          >
            <Download size={12} /> <span className="hidden sm:inline">Download</span>
          </button>
        </div>
      </div>

      {/* Scrollable PDF Surface with Quick Navigation */}
      {!normalizedUrl ? (
        <div className="h-72 bg-slate-50 flex items-center justify-center">
          <div className="text-center px-6">
            <FileText size={32} className="text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-500">{title}</p>
            <p className="text-xs text-slate-400 mt-1">PDF preview appears here when published.</p>
          </div>
        </div>
      ) : loading ? (
        <div className="h-96 bg-slate-100 flex flex-col items-center justify-center text-slate-500">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600 mb-3" />
          <p className="text-sm font-medium">Loading PDF document...</p>
        </div>
      ) : error ? (
        <div className="h-72 bg-slate-50 flex items-center justify-center p-6">
          <div className="text-center max-w-md">
            <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-800 mb-1">PDF Could Not Be Loaded</p>
            <p className="text-xs text-slate-500">{error}</p>
          </div>
        </div>
      ) : (
        <div className="relative">
          <div
            ref={scrollRef}
            data-pdf-scroll
            onScroll={checkScrollProgress}
            className={`${heightClass} overflow-auto bg-slate-200/75 p-4 space-y-4`}
          >
            {Array.from({ length: numPages }, (_, idx) => (
              <PdfPage
                key={`${idx + 1}-${zoom}`}
                pdfDoc={pdfDoc}
                pageNumber={idx + 1}
                totalPages={numPages}
                scale={zoom}
                onRendered={handlePageRendered}
                registerRef={registerPageRef}
              />
            ))}
          </div>

          {/* Floating Scroll & Page Quick-Controls inside Viewport */}
          <div className="absolute bottom-4 right-5 flex items-center gap-1.5 z-10">
            {currentPage > 1 && (
              <button
                type="button"
                onClick={() => handleScrollStep("up")}
                className="h-8 px-2.5 rounded-full bg-white/95 hover:bg-white text-slate-700 shadow-lg border border-slate-200 text-xs font-semibold flex items-center gap-1 transition-all"
                title="Scroll Up"
              >
                <ArrowUp size={13} /> Up
              </button>
            )}
            {canScrollMore && (
              <button
                type="button"
                onClick={() => handleScrollStep("down")}
                className="h-8 px-3 rounded-full bg-blue-600 hover:bg-blue-500 text-white shadow-lg text-xs font-semibold flex items-center gap-1.5 transition-all"
                title="Scroll down through PDF"
              >
                <ArrowDown size={13} /> Scroll Down
              </button>
            )}
          </div>
        </div>
      )}

      {/* Scroll-to-End Progress Footer */}
      {requireFullScroll && normalizedUrl && !error && (
        <div className="bg-slate-900 px-4 py-2.5 flex items-center justify-between gap-3 border-t border-slate-800 flex-wrap">
          <div className="flex items-center gap-2 text-xs font-medium">
            {readComplete ? (
              <span className="text-emerald-400 flex items-center gap-1.5 font-semibold">
                <CheckCircle2 size={14} /> Scrolled to end — next step unlocked
              </span>
            ) : (
              <span className="text-amber-300 flex items-center gap-1.5">
                <Lock size={13} /> Scroll to the bottom of the PDF (or use Scroll Down) to unlock the next step
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 ml-auto">
            {canScrollMore && (
              <button
                type="button"
                onClick={() => handleScrollStep("down")}
                className="h-7 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors"
              >
                <ArrowDown size={12} /> Next Section
              </button>
            )}
            <div className="flex items-center gap-2 min-w-[130px]">
              <div className="flex-1 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    readComplete ? "bg-emerald-500" : "bg-blue-500"
                  }`}
                  style={{ width: `${scrollPct}%` }}
                />
              </div>
              <span className="text-[11px] font-bold text-slate-300 w-9 text-right">{scrollPct}%</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
