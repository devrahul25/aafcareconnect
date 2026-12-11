import { useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Circle, PlayCircle, Lock, FileText } from "lucide-react";
import HandbookReaderModal from "./HandbookReaderModal";

function lessonsTotal(course) {
  return course.modules.reduce((n, m) => n + m.lessons.length, 0);
}

export default function CourseSidebar({
  course,
  currentModuleIdx,
  currentLessonIdx,
  completedLessons,
  lockedAfterIndex = Infinity,
  onSelect,
  onContinue,
  onBack,
  backLabel = "← Back to My Learning",
}) {
  const [activeHandbook, setActiveHandbook] = useState(null);
  const courseResources = Array.isArray(course?.resources)
    ? course.resources.filter((r) => r && r.url)
    : [];
  const total = lessonsTotal(course) || 1;
  const doneCount = completedLessons.size;
  const overallPct = Math.round((doneCount / total) * 100);

  let runningIdx = -1;

  return (
    <aside className="w-72 flex-shrink-0 h-full sidebar flex flex-col">
      {/* Course header */}
      <div className="px-4 py-4 border-b border-white/5 flex-shrink-0">
        {typeof onBack === "function" ? (
          <button
            type="button"
            onClick={onBack}
            className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 mb-2 font-medium"
          >
            {backLabel}
          </button>
        ) : (
          <Link to="/learner/learning" className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 mb-2 font-medium">
            {backLabel}
          </Link>
        )}
        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1">Course</p>
        <h1 className="font-heading font-bold text-white text-sm leading-snug">{course.title}</h1>
        <p className="text-[11px] text-slate-500 mt-1">{course.category} · {course.level}</p>
      </div>

      {/* Modules / lessons */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-4">
        {course.modules.map((mod, mi) => {
          const modTotal = mod.lessons.length;
          const modDone = mod.lessons.filter((l) => completedLessons.has(l.id)).length;
          const modPct = modTotal ? Math.round((modDone / modTotal) * 100) : 0;
          return (
            <div key={mod.id}>
              <div className="flex items-center justify-between px-2 mb-1.5">
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-600">
                  Module {mi + 1} · {mod.title}
                </p>
                <span className="text-[10px] font-bold text-blue-400">{modPct}%</span>
              </div>
              <div className="space-y-0.5">
                {mod.lessons.map((lesson, li) => {
                  runningIdx += 1;
                  const done = completedLessons.has(lesson.id);
                  const current = mi === currentModuleIdx && li === currentLessonIdx;
                  const isLocked = !done && runningIdx > lockedAfterIndex;
                  const Icon = isLocked
                    ? Lock
                    : done
                    ? CheckCircle2
                    : lesson.uiType === "assessment" || lesson.type === "QUIZ"
                    ? PlayCircle
                    : Circle;

                  return (
                    <button
                      key={lesson.id}
                      disabled={isLocked}
                      title={isLocked ? "Complete the previous video or PDF lesson to unlock" : undefined}
                      onClick={() => !isLocked && onSelect(mi, li)}
                      className={`sidebar-item w-full text-left flex items-start gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium ${
                        current ? "active" : ""
                      } ${isLocked ? "opacity-45 cursor-not-allowed" : ""}`}
                    >
                      <Icon
                        size={15}
                        className={`flex-shrink-0 mt-0.5 ${
                          isLocked
                            ? "text-slate-600"
                            : done
                            ? "text-emerald-400"
                            : current
                            ? "text-white"
                            : "text-slate-500"
                        }`}
                      />
                      <span className="leading-snug">
                        {lesson.title}
                        <span className="block text-[10px] text-slate-500 font-normal">{lesson.duration}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Course Handbooks */}
      {courseResources.length > 0 && (
        <div className="px-3 py-3 border-t border-white/5 flex-shrink-0">
          <p className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1.5">
            Handbooks ({courseResources.length})
          </p>
          <div className="space-y-1 max-h-32 overflow-y-auto">
            {courseResources.map((resItem, idx) => (
              <button
                key={resItem.id || idx}
                type="button"
                onClick={() => setActiveHandbook(resItem)}
                className="sidebar-item w-full text-left flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-300 hover:text-white"
                title={`Read ${resItem.title}`}
              >
                <FileText size={13} className="text-blue-400 flex-shrink-0" />
                <span className="truncate flex-1">{resItem.title}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Footer progress */}
      <div className="px-4 py-3 border-t border-white/5 flex-shrink-0">
        <div>
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
            <span>{doneCount} of {lessonsTotal(course)} lessons</span>
            <span className="font-bold text-blue-400">{overallPct}%</span>
          </div>
          <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full bg-blue-600 rounded-full transition-all duration-500" style={{ width: `${overallPct}%` }} />
          </div>
        </div>
      </div>

      <HandbookReaderModal
        resource={activeHandbook}
        onClose={() => setActiveHandbook(null)}
      />
    </aside>
  );
}
