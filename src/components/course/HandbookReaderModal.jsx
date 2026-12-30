import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X, FileText, Download, ExternalLink } from "lucide-react";
import PdfBlock from "./blocks/PdfBlock";
import { resolveMediaUrl } from "@/lib/chunkedUpload";

function inferFileType(resource) {
  if (resource?.file_type) return String(resource.file_type).toUpperCase();
  if (resource?.fileType) return String(resource.fileType).toUpperCase();
  const cleanUrl = String(resource?.url || "").split("?")[0].toLowerCase();
  if (cleanUrl.endsWith(".pdf")) return "PDF";
  if (cleanUrl.endsWith(".docx")) return "DOCX";
  if (cleanUrl.endsWith(".doc")) return "DOC";
  if (cleanUrl.endsWith(".txt")) return "TXT";
  return "LINK";
}

function isPdfResource(resource) {
  const fileType = inferFileType(resource);
  const cleanUrl = String(resource?.url || "").split("?")[0].toLowerCase();
  return fileType === "PDF" || cleanUrl.endsWith(".pdf");
}

export default function HandbookReaderModal({ resource, onClose }) {
  useEffect(() => {
    if (!resource) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [resource, onClose]);

  if (!resource) return null;

  const resolvedUrl = resolveMediaUrl(resource.url);
  const fileType = inferFileType(resource);
  const isPdf = isPdfResource(resource);

  // Rendered outside the side panels, which move and would otherwise carry it with them
  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3 flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
              <FileText size={18} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  {resource.title || "Course Handbook"}
                </h3>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600 flex-shrink-0">
                  {fileType}
                </span>
              </div>
              <p className="text-xs text-slate-500">Course Handbook &amp; Reference Material</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            {resolvedUrl && (
              <a
                href={resolvedUrl}
                target="_blank"
                rel="noopener noreferrer"
                download={fileType !== "LINK" ? resource.title || true : undefined}
                className="h-8 px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1.5 transition-colors"
              >
                {fileType === "LINK" ? <ExternalLink size={13} /> : <Download size={13} />}
                <span>{fileType === "LINK" ? "Open Link" : "Download"}</span>
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close handbook reader"
              className="w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-slate-100/70">
          {isPdf && resolvedUrl ? (
            <PdfBlock
              url={resolvedUrl}
              title={resource.title}
              requireFullScroll={false}
              heightClass="h-[70vh]"
            />
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center max-w-lg mx-auto my-8 space-y-4">
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                <FileText size={24} />
              </div>
              <div>
                <h4 className="text-base font-bold text-slate-900">{resource.title}</h4>
                <p className="text-sm text-slate-500 mt-1">
                  This {fileType} handbook can be opened or downloaded directly using the button below.
                </p>
              </div>
              {resolvedUrl && (
                <a
                  href={resolvedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={fileType !== "LINK" ? resource.title || true : undefined}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors"
                >
                  {fileType === "LINK" ? <ExternalLink size={15} /> : <Download size={15} />}
                  {fileType === "LINK" ? "Open Handbook Link" : "Open / Download Handbook"}
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
