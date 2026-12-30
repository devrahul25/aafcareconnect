import React, { useMemo, useState } from "react";
import { BookOpen, Eye, X } from "lucide-react";
import CourseSidebar from "@/components/course/CourseSidebar";
import CourseTopBar from "@/components/course/CourseTopBar";
import LessonContent from "@/components/course/LessonContent";
import CardAssessment from "@/components/course/CardAssessment";
import CertificateScreen from "@/components/course/CertificateScreen";
import LearningPanel from "@/components/course/LearningPanel";
import { useAuth } from "@/lib/AuthContext";

export default function TemplatePreviewModal({ course, onClose }) {
  const { user } = useAuth();
  const [currentModuleIdx, setCurrentModuleIdx] = useState(0);
  const [currentLessonIdx, setCurrentLessonIdx] = useState(0);
  const [completedLessons, setCompletedLessons] = useState(() => new Set());
  const [passedCourse, setPassedCourse] = useState(false);
  const [showCertificate, setShowCertificate] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [panel, setPanel] = useState({ notes: "", learned: "", practice: "" });

  const transformedCourse = useMemo(() => {
    if (!course) return null;

    const modules = (course.sections || []).map((section) => {
      const lessons = [];

      (section.videos || []).forEach((item) => {
        lessons.push({
          ...item,
          id: item.id,
          title: item.title,
          type: "VIDEO",
          uiType: "VIDEO",
          duration: item.duration_secs ? `${Math.max(1, Math.round(item.duration_secs / 60))} min` : "5 min",
        });
      });

      (section.documents || []).forEach((item) => {
        const docType = item.file_type === "ZIP" ? "DOWNLOAD" : "DOCUMENT";
        lessons.push({
          ...item,
          id: item.id,
          title: item.title,
          type: docType,
          uiType: docType,
          duration: "5 min",
        });
      });

      (section.rich_text_lessons || []).forEach((item) => {
        const normalizedContent =
          typeof item.content === "string"
            ? item.content
            : item.content?.question || (item.content ? JSON.stringify(item.content) : "");
        lessons.push({
          ...item,
          id: item.id,
          title: item.title,
          content: normalizedContent,
          type: "RICH_TEXT",
          uiType: "RICH_TEXT",
          duration: "5 min",
        });
      });

      (section.quizzes || []).forEach((quiz) => {
        const formattedQuestions = (quiz.questions || []).map((q) => ({
          q: q.question,
          options: (q.answers || []).map((a) => a.text),
          correct: (q.answers || []).findIndex((a) => a.is_correct),
          explanation: q.explanation || "No explanation provided.",
        }));

        lessons.push({
          ...quiz,
          id: quiz.id,
          title: quiz.title,
          type: "QUIZ",
          uiType: "assessment",
          questions: formattedQuestions,
          duration: quiz.time_limit ? `${quiz.time_limit} min` : "5 min",
        });
      });

      lessons.sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));

      return {
        id: section.id,
        title: section.title,
        lessons,
      };
    });

    return { ...course, modules };
  }, [course]);

  const allLessons = useMemo(() => {
    if (!transformedCourse) return [];
    return transformedCourse.modules.flatMap((m, mi) =>
      m.lessons.map((l, li) => ({ ...l, _mi: mi, _li: li }))
    );
  }, [transformedCourse]);

  if (!transformedCourse || allLessons.length === 0) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
            <BookOpen size={22} />
          </div>
          <h3 className="font-bold text-slate-900 text-lg">Nothing to Preview Yet</h3>
          <p className="text-sm text-slate-500 mt-1 mb-6">
            Add at least one module with a video, PDF, rich text, or quiz in the Curriculum tab to preview how learners will see this course.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Back to Course Builder
          </button>
        </div>
      </div>
    );
  }

  const safeModuleIdx = Math.min(currentModuleIdx, transformedCourse.modules.length - 1);
  const currentMod = transformedCourse.modules[safeModuleIdx] || { title: "", lessons: [] };
  const safeLessonIdx = Math.min(currentLessonIdx, Math.max(0, currentMod.lessons.length - 1));
  const lesson = currentMod.lessons[safeLessonIdx] || allLessons[0];

  const totalLessons = allLessons.length || 1;
  const progressPercent = passedCourse ? 100 : Math.min(100, Math.round((completedLessons.size / totalLessons) * 100));

  const parseMin = (d) => parseInt(String(d).replace(/[^\d]/g, ""), 10) || 0;
  const remainingMin = allLessons
    .filter((l) => !completedLessons.has(l.id))
    .reduce((n, l) => n + parseMin(l.duration), 0);
  const estimatedTime = remainingMin >= 60 ? `${Math.floor(remainingMin / 60)}h ${remainingMin % 60}m` : `${remainingMin} min`;

  const selectLesson = (mi, li) => {
    setShowCertificate(false);
    setCurrentModuleIdx(mi);
    setCurrentLessonIdx(li);
  };

  const advanceNext = () => {
    let mi = safeModuleIdx;
    let li = safeLessonIdx + 1;
    while (mi < transformedCourse.modules.length) {
      if (transformedCourse.modules[mi]?.lessons[li]) {
        selectLesson(mi, li);
        return true;
      }
      mi += 1;
      li = 0;
    }
    return false;
  };

  const goPrev = () => {
    if (showCertificate) {
      setShowCertificate(false);
      return;
    }
    let mi = safeModuleIdx;
    let li = safeLessonIdx - 1;
    while (mi >= 0) {
      if (li >= 0 && transformedCourse.modules[mi]?.lessons[li]) {
        selectLesson(mi, li);
        return;
      }
      mi -= 1;
      if (mi >= 0) {
        li = (transformedCourse.modules[mi]?.lessons?.length || 1) - 1;
      }
    }
  };

  const goNext = () => {
    if (isLast) {
      if (lesson) {
        const nextSet = new Set(completedLessons).add(lesson.id);
        setCompletedLessons(nextSet);
      }
      setPassedCourse(true);
      setShowCertificate(true);
      return;
    }
    advanceNext();
  };

  const markComplete = () => {
    if (!lesson) return;
    const nextSet = new Set(completedLessons).add(lesson.id);
    setCompletedLessons(nextSet);
    if (nextSet.size >= totalLessons) {
      setPassedCourse(true);
    }
    if (isLast) {
      setShowCertificate(true);
    }
  };

  const isFirst = safeModuleIdx === 0 && safeLessonIdx === 0;
  const isLast = safeModuleIdx === transformedCourse.modules.length - 1 && safeLessonIdx >= currentMod.lessons.length - 1;
  const showRightPanel = !showCertificate && lesson?.uiType !== "assessment";

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-50">
      {/* Preview Mode Banner */}
      <div className="h-11 bg-slate-900 text-white px-4 flex items-center justify-between flex-shrink-0 border-b border-white/10">
        <div className="flex items-center gap-2 text-xs font-medium">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-600/20 text-blue-300 border border-blue-500/30 font-semibold">
            <Eye size={13} /> Learner Preview Mode
          </span>
          <span className="text-slate-400 hidden sm:inline">
            Testing how "{transformedCourse.title}" plays for learners (free navigation enabled)
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="h-7 px-3 text-xs font-semibold text-slate-200 bg-white/10 hover:bg-white/20 rounded-lg flex items-center gap-1.5 transition-colors"
        >
          <X size={13} /> Exit Preview
        </button>
      </div>

      {/* Course Player Shell */}
      <div className="flex flex-1 min-h-0 overflow-hidden bg-slate-50">
        <CourseSidebar
          course={transformedCourse}
          currentModuleIdx={safeModuleIdx}
          currentLessonIdx={safeLessonIdx}
          completedLessons={completedLessons}
          lockedAfterIndex={Infinity}
          onSelect={selectLesson}
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          onBack={onClose}
          backLabel="← Back to Course Builder"
        />

        <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
          <CourseTopBar
            courseTitle={transformedCourse.title}
            moduleTitle={currentMod.title}
            lessonTitle={lesson?.title}
            progressPercent={progressPercent}
            estimatedTime={estimatedTime}
            isFirst={isFirst}
            isLast={isLast}
            isCompleted={true}
            disableNext={false}
            disableMarkComplete={false}
            onPrev={goPrev}
            onNext={goNext}
            onMarkComplete={markComplete}
          onOpenMenu={() => setMenuOpen(true)}
          onOpenNotes={showRightPanel ? () => setNotesOpen(true) : undefined}
          />

          <div className="flex flex-1 min-h-0 overflow-hidden">
            <div className="flex flex-1 min-w-0 overflow-hidden">
              {showCertificate ? (
                <CertificateScreen
                  course={transformedCourse}
                  learnerName={user?.full_name || "Learner Preview"}
                  organisationName={user?.organization?.name || "AAF CareConnect"}
                  organisationLogo={user?.organization?.certificate_logo_url || user?.organization?.logo_url}
                />
              ) : lesson?.uiType === "assessment" ? (
                <CardAssessment
                  key={lesson.id}
                  questions={lesson.questions || []}
                  passMark={lesson.pass_mark || transformedCourse.pass_mark || 80}
                  courseTitle={transformedCourse.title}
                  isFinalStep={isLast || completedLessons.size >= totalLessons - (completedLessons.has(lesson.id) ? 0 : 1)}
                  alreadyCompleted={completedLessons.has(lesson.id)}
                  onPass={() => {
                    const nextSet = new Set(completedLessons).add(lesson.id);
                    setCompletedLessons(nextSet);
                    if (isLast || nextSet.size >= totalLessons) {
                      setPassedCourse(true);
                      setShowCertificate(true);
                    } else {
                      advanceNext();
                    }
                  }}
                  onContinue={() => {
                    if (isLast || completedLessons.size >= totalLessons) {
                      setPassedCourse(true);
                      setShowCertificate(true);
                    } else {
                      advanceNext();
                    }
                  }}
                />
              ) : (
                <LessonContent
                  lesson={lesson}
                  onPrev={goPrev}
                  onNext={goNext}
                  isFirst={isFirst}
                  isLast={isLast}
                  isCompleted={true}
                  onMediaComplete={markComplete}
                />
              )}
            </div>

            {showRightPanel && (
              <LearningPanel
                lesson={lesson}
                panel={panel}
                setPanel={setPanel}
              open={notesOpen}
              onClose={() => setNotesOpen(false)}
                courseResources={transformedCourse.resources || []}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
