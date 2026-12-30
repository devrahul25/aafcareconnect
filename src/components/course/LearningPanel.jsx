import { useState } from "react";
import { NotebookPen, BookOpen, FileDown, Save, CheckCircle2, FileText, Eye, Download, X } from "lucide-react";
import { resolveMediaUrl } from "@/lib/chunkedUpload";
import CourseDrawer from "./CourseDrawer";
import HandbookReaderModal from "./HandbookReaderModal";

const TABS = [
  { key: "notes",     label: "Notes",            icon: NotebookPen },
  { key: "journal",   label: "Reflective Journal", icon: BookOpen },
  { key: "resources", label: "Resources",        icon: FileDown },
];

function inferResourceType(item) {
  if (item?.file_type) return String(item.file_type).toUpperCase();
  if (item?.fileType) return String(item.fileType).toUpperCase();
  const cleanUrl = String(item?.url || "").split("?")[0].toLowerCase();
  if (cleanUrl.endsWith(".pdf")) return "PDF";
  if (cleanUrl.endsWith(".docx")) return "DOCX";
  if (cleanUrl.endsWith(".doc")) return "DOC";
  if (cleanUrl.endsWith(".txt")) return "TXT";
  return "LINK";
}

export default function LearningPanel({ lesson, panel, setPanel, courseResources = [], open = false, onClose }) {
  const [tab, setTab] = useState("notes");
  const [saved, setSaved] = useState(false);
  const [activeResource, setActiveResource] = useState(null);

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const update = (field, value) => setPanel((p) => ({ ...p, [field]: value }));

  const mappedCourseResources = Array.isArray(courseResources)
    ? courseResources
        .filter((r) => r && r.url)
        .map((r) => ({
          id: r.id,
          title: r.title || "Course Handbook",
          url: r.url,
          fileType: inferResourceType(r),
          file_type: inferResourceType(r),
        }))
    : [];

  // Pull any lesson-level resource blocks if present
  const contentBlocks = Array.isArray(lesson?.content) ? lesson.content : [];
  const lessonResources = contentBlocks
    .filter((b) => b?.type === "resource")
    .map((b) => ({
      title: b.title,
      url: b.url,
      fileType: inferResourceType(b),
      file_type: inferResourceType(b),
    }));
  const resources = [...mappedCourseResources, ...lessonResources];

  return (
    <CourseDrawer side="right" inlineFrom="xl" open={open} onClose={onClose} label="Notes and resources" className="w-80 bg-white border-l border-slate-200">
      <div className="xl:hidden flex items-center justify-between pl-4 pr-2 py-1 border-b border-slate-200 flex-shrink-0">
        <p className="text-sm font-bold text-slate-900">Notes and resources</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close notes"
          className="w-11 h-11 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100"
        >
          <X size={20} />
        </button>
      </div>
      {/* Tabs */}
      <div className="flex border-b border-slate-200 flex-shrink-0">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex-1 px-2 py-3 text-xs font-semibold flex flex-col items-center gap-1 border-b-2 -mb-px transition-colors ${
                tab === t.key ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              <Icon size={15} />
              <span className="inline-flex items-center gap-1">
                {t.label}
                {t.key === "resources" && resources.length > 0 && (
                  <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-blue-100 text-blue-700">
                    {resources.length}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {/* Notes */}
        {tab === "notes" && (
          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Personal Notes</p>
            <textarea
              value={panel.notes || ""}
              onChange={(e) => update("notes", e.target.value)}
              placeholder="Jot down key thoughts, reminders or questions for this lesson…"
              rows={12}
              className="w-full p-3 text-base sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
            />
            <button
              onClick={handleSave}
              className="w-full h-9 text-sm font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 flex items-center justify-center gap-2 transition-colors"
            >
              {saved ? <><CheckCircle2 size={14} /> Saved</> : <><Save size={14} /> Save Notes</>}
            </button>
            {panel.notes && panel.notes.trim().length > 0 && (
              <p className="text-[11px] text-slate-400">{panel.notes.trim().split(/\s+/).length} words saved locally.</p>
            )}
          </div>
        )}

        {/* Reflective Journal */}
        {tab === "journal" && (
          <div className="space-y-4">
            <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Reflective Journal</p>
            <div>
              <label className="field-label">What have you learned?</label>
              <textarea
                value={panel.learned || ""}
                onChange={(e) => update("learned", e.target.value)}
                placeholder="Summarise the most important things you take from this lesson…"
                rows={5}
                className="w-full p-3 text-base sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
              />
            </div>
            <div>
              <label className="field-label">How will this affect your practice?</label>
              <textarea
                value={panel.practice || ""}
                onChange={(e) => update("practice", e.target.value)}
                placeholder="Describe what you will do differently as a foster carer…"
                rows={5}
                className="w-full p-3 text-base sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
              />
            </div>
            <button
              onClick={handleSave}
              className="w-full h-9 text-sm font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 flex items-center justify-center gap-2 transition-colors"
            >
              {saved ? <><CheckCircle2 size={14} /> Saved</> : <><Save size={14} /> Save Journal Entry</>}
            </button>
          </div>
        )}

        {/* Resources */}
        {tab === "resources" && (
          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
              Course Handbooks &amp; Resources
            </p>
            {resources.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 text-center">
                <FileText size={20} className="mx-auto text-slate-400 mb-2" />
                <p className="text-xs font-medium text-slate-600">No handbooks added to this course yet.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {resources.map((r, i) => {
                  const resolved = resolveMediaUrl(r.url);
                  return (
                    <div
                      key={r.id || i}
                      className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 hover:border-blue-200 hover:bg-blue-50/40 transition-colors space-y-2"
                    >
                      <button
                        type="button"
                        onClick={() => r.url && setActiveResource(r)}
                        disabled={!r.url}
                        className="w-full text-left flex items-start gap-2.5 disabled:opacity-60"
                      >
                        <FileText
                          size={16}
                          className={`mt-0.5 flex-shrink-0 ${
                            r.fileType === "DOCX" || r.fileType === "DOC"
                              ? "text-amber-500"
                              : r.fileType === "LINK"
                              ? "text-blue-500"
                              : "text-red-500"
                          }`}
                        />
                        <span className="flex-1 text-sm font-medium text-slate-800 leading-snug break-words">
                          {r.title}
                        </span>
                        <span className="text-[9px] font-bold text-slate-500 bg-white border border-slate-200 rounded px-1.5 py-0.5 flex-shrink-0">
                          {r.fileType}
                        </span>
                      </button>

                      {r.url && (
                        <div className="flex items-center gap-2 pl-6">
                          <button
                            type="button"
                            onClick={() => setActiveResource(r)}
                            className="h-7 px-2.5 rounded-md bg-white border border-slate-200 text-[11px] font-semibold text-blue-600 hover:bg-blue-50 inline-flex items-center gap-1 transition-colors"
                          >
                            <Eye size={12} /> Read
                          </button>
                          {resolved && (
                            <a
                              href={resolved}
                              target="_blank"
                              rel="noopener noreferrer"
                              download={r.fileType !== "LINK" ? r.title || true : undefined}
                              className="h-7 px-2.5 rounded-md bg-white border border-slate-200 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 inline-flex items-center gap-1 transition-colors"
                            >
                              <Download size={12} /> {r.fileType === "LINK" ? "Open" : "Download"}
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            <p className="text-[11px] text-slate-400 pt-1">
              Lesson: <span className="font-medium text-slate-500">{lesson?.title}</span>
            </p>
          </div>
        )}
      </div>

      <HandbookReaderModal
        resource={activeResource}
        onClose={() => setActiveResource(null)}
      />
    </CourseDrawer>
  );
}