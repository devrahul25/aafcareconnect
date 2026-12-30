import { ChevronLeft, ChevronRight, Lock } from "lucide-react";
import RichTextBlock from "./blocks/RichTextBlock";
import VideoBlock from "./blocks/VideoBlock";
import PdfBlock from "./blocks/PdfBlock";
import ResourceBlock from "./blocks/ResourceBlock";

function Block({ lesson, isCompleted, onMediaComplete }) {
  switch (lesson.type) {
    case "RICH_TEXT":
      return <RichTextBlock text={lesson.content} title={lesson.title} />;
    case "VIDEO":
      return (
        <VideoBlock
          key={lesson.id}
          url={lesson.s3_key || lesson.cloudfront_url}
          title={lesson.title}
          transcript={lesson.transcript}
          isCompleted={isCompleted}
          requireFullWatch={true}
          onVideoComplete={onMediaComplete}
        />
      );
    case "DOCUMENT":
      return (
        <PdfBlock
          key={lesson.id}
          url={lesson.s3_key || lesson.cloudfront_url}
          title={lesson.title}
          isCompleted={isCompleted}
          requireFullScroll={true}
          onDocumentComplete={onMediaComplete}
        />
      );
    case "DOWNLOAD":
      return <ResourceBlock title={lesson.title} url={lesson.s3_key || lesson.cloudfront_url} fileType="download" />;
    default:
      return <p className="text-sm text-slate-400">Unsupported lesson type.</p>;
  }
}

export default function LessonContent({
  lesson,
  onPrev,
  onNext,
  isFirst,
  isLast,
  isCompleted,
  onMediaComplete,
}) {
  const isStepBlocked = (lesson.type === "VIDEO" || lesson.type === "DOCUMENT") && !isCompleted;
  const lockMessage =
    lesson.type === "DOCUMENT"
      ? "Scroll to the end of the PDF to unlock next step"
      : "Watch full video to unlock next step";

  return (
    <div className="flex flex-col flex-1 min-w-0 overflow-hidden bg-slate-50">
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-6">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-blue-600 mb-1">Lesson</p>
            <h1 className="font-heading font-bold text-2xl text-slate-900">{lesson.title}</h1>
            <p className="text-sm text-slate-400 mt-1 flex items-center gap-1.5">{lesson.duration}</p>
          </div>
          <Block lesson={lesson} isCompleted={isCompleted} onMediaComplete={onMediaComplete} />
        </div>
      </div>

      {/* Previous / Next lesson */}
      <div className="flex-shrink-0 border-t border-slate-200 bg-white px-4 sm:px-6 py-3 flex items-center justify-between gap-2 sm:gap-3 flex-wrap">
        <button
          onClick={onPrev}
          disabled={isFirst}
          className="h-11 sm:h-10 px-3 sm:px-4 flex-1 sm:flex-none justify-center text-sm font-semibold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 transition-colors"
        >
          <ChevronLeft size={16} /> Previous<span className="hidden sm:inline -ml-1">Lesson</span>
        </button>

        {/* On phones the parts line up with the Previous button, with the message above them */}
        <div className="contents sm:flex sm:items-center sm:gap-3 sm:ml-auto">
          {isStepBlocked && (
            <span className="order-first sm:order-none w-full sm:w-auto text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg flex items-center gap-1.5">
              <Lock size={12} /> {lockMessage}
            </span>
          )}
          <button
            onClick={onNext}
            disabled={isStepBlocked}
            className="h-11 sm:h-10 px-3 sm:px-5 flex-1 sm:flex-none justify-center text-sm font-semibold bg-blue-600 text-white rounded-xl hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 transition-colors"
          >
            {isLast ? "Finish Course" : "Next Lesson"} <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
