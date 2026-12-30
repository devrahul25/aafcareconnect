import React, { useState, useMemo, useEffect, useRef } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/api/apiClient";
import CourseSidebar from "@/components/course/CourseSidebar";
import CourseTopBar from "@/components/course/CourseTopBar";
import LessonContent from "@/components/course/LessonContent";
import CardAssessment from "@/components/course/CardAssessment";
import CertificateScreen from "@/components/course/CertificateScreen";
import LearningPanel from "@/components/course/LearningPanel";
import { useAuth } from "@/lib/AuthContext";
import { Loader2 } from "lucide-react";
import { toast } from "@/components/ui/use-toast";

export default function CoursePlayer() {
  const { user } = useAuth();
  const { courseId } = useParams();
  const queryClient = useQueryClient();
  const learnerName = user?.full_name || "Foster Carer";

  // 1. Fetch Enrolment & Course Data securely
  const { data: enrolmentData, isLoading, error } = useQuery({
    queryKey: ['learner-course', courseId],
    queryFn: () => apiClient.get(`/course-enrolments/course/${courseId}/learner-view`).then(res => res.data.data),
    retry: false
  });

  // 2. Transform the fetched data into the structure expected by the Player
  const transformedCourse = useMemo(() => {
    if (!enrolmentData?.course) return null;
    
    const course = enrolmentData.course;
    
    const modules = course.sections?.map(section => {
      // Flatten all lesson types into a single array and sort by sort_order
      let lessons = [];
      
      const processItems = (items, type) => {
        if (!items) return;
        items.forEach(item => {
          lessons.push({
            ...item,
            id: item.id,
            title: item.title,
            type: type, // 'VIDEO', 'DOCUMENT', 'RICH_TEXT', 'QUIZ'
            // For UI compatibility, map 'QUIZ' to 'assessment'
            uiType: type === 'QUIZ' ? 'assessment' : type,
            duration: item.duration_secs ? `${Math.round(item.duration_secs / 60)} min` : '5 min'
          });
        });
      };

      processItems(section.videos, 'VIDEO');
      processItems(section.documents, 'DOCUMENT');
      processItems(section.rich_text_lessons, 'RICH_TEXT');
      
      // Handle Quizzes specifically to map questions and answers
      if (section.quizzes) {
          section.quizzes.forEach(quiz => {
              const formattedQuestions = (quiz.questions || []).map(q => ({
                  q: q.question,
                  options: (q.answers || []).map(a => a.text),
                  correct: (q.answers || []).findIndex(a => a.is_correct),
                  explanation: q.explanation || "No explanation provided."
              }));

              lessons.push({
                  ...quiz,
                  id: quiz.id,
                  title: quiz.title,
                  type: 'QUIZ',
                  uiType: 'assessment',
                  questions: formattedQuestions,
                  duration: quiz.time_limit ? `${quiz.time_limit} min` : '5 min'
              });
          });
      }

      lessons.sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));

      return {
        id: section.id,
        title: section.title,
        lessons
      };
    }) || [];

    return { ...course, modules };
  }, [enrolmentData]);

  const allLessons = useMemo(() => {
    if (!transformedCourse) return [];
    return transformedCourse.modules.flatMap((m, mi) => 
      m.lessons.map((l, li) => ({ ...l, _mi: mi, _li: li }))
    );
  }, [transformedCourse]);

  // 3. Local State Management
  const [currentModuleIdx, setCurrentModuleIdx] = useState(0);
  const [currentLessonIdx, setCurrentLessonIdx] = useState(0);
  const [completedLessons, setCompletedLessons] = useState(new Set());
  const [passedCourse, setPassedCourse] = useState(false);
  const [showCertificate, setShowCertificate] = useState(false);
  const [issuedCertificate, setIssuedCertificate] = useState(null);
  const [lastQuizScore, setLastQuizScore] = useState(100);
  const [quizInProgress, setQuizInProgress] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [panel, setPanel] = useState({ notes: "", learned: "", practice: "" });

  const hasResumed = useRef(false);

  // Set only when the certificate has expired: the work listed here has to be done again to renew it
  const renewal = enrolmentData?.renewal || null;

  // Initialize completed lessons from backend data on load
  useEffect(() => {
    if (enrolmentData?.lesson_progress) {
      const toRepeat = new Set(enrolmentData.renewal?.lesson_ids || []);
      const completedIds = enrolmentData.lesson_progress
        .filter(p => p.status === 'COMPLETED' && !toRepeat.has(p.lesson_id))
        .map(p => p.lesson_id);
      setCompletedLessons(new Set(completedIds));
      setPassedCourse(enrolmentData.status === 'COMPLETED' && !enrolmentData.renewal);

      // Open where the learner left off, once. Finished courses open at the start.
      const isFinished = enrolmentData.status === 'COMPLETED' && !enrolmentData.renewal;
      if (!hasResumed.current && allLessons.length) {
        hasResumed.current = true;
        const next = allLessons.find((l) => !completedIds.includes(l.id)) || allLessons[allLessons.length - 1];
        if (!isFinished && completedIds.length) {
          setCurrentModuleIdx(next._mi);
          setCurrentLessonIdx(next._li);
        }
      }
    }
  }, [enrolmentData, allLessons]);

  // 4. API Mutations for Progress
  const updateProgressMutation = useMutation({
    mutationFn: (data) => apiClient.post(`/course-enrolments/course/${courseId}/lesson-progress`, data),
    onError: (_err, data) => {
      // Not saved, so do not show it as done
      setCompletedLessons((prev) => {
        const next = new Set(prev);
        next.delete(data.lesson_id);
        return next;
      });
      toast({
        title: "Progress not saved",
        description: "Please check your connection and try this lesson again.",
        variant: "destructive"
      });
    }
  });

  const saveQuizResultMutation = useMutation({
    mutationFn: (data) => apiClient.post(`/course-enrolments/course/${courseId}/lesson-progress`, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
  });

  const syncOverallProgressMutation = useMutation({
    mutationFn: (percent) => apiClient.post(`/course-enrolments/${enrolmentData.id}/progress`, { progress_percent: percent })
  });

  const completeCourseMutation = useMutation({
    mutationFn: (score) => apiClient.post(`/course-enrolments/${enrolmentData.id}/complete`, { score }),
    onSuccess: (res) => {
      const completionData = res?.data?.data || res?.data || {};
      if (completionData?.issued_certificate) {
        setIssuedCertificate(completionData.issued_certificate);
      }
      setPassedCourse(true);
      setShowCertificate(true);
      queryClient.invalidateQueries({ queryKey: ['learner-course', courseId] });
      queryClient.invalidateQueries({ queryKey: ['learner-enrolments'] });
      queryClient.invalidateQueries({ queryKey: ['course-enrolments'] });
      queryClient.invalidateQueries({ queryKey: ['learner-certificates'] });
      queryClient.invalidateQueries({ queryKey: ['cpd-certificates'] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({ title: "Congratulations!", description: "You have completed the course and earned your certificate." });
    },
    onError: (err) => {
      const errorData = err.response?.data?.error;
      toast({
        title: "Course not completed yet",
        description: (typeof errorData === 'string' ? errorData : errorData?.message) || "Please check your connection and try again.",
        variant: "destructive"
      });
      queryClient.invalidateQueries({ queryKey: ['learner-course', courseId] });
    }
  });

  // Render Loading / Error
  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }
  
  if (!transformedCourse || error) {
    const errorData = error?.response?.data?.error;
    const message =
      (typeof errorData === 'string' ? errorData : errorData?.message) ||
      "This course could not be loaded. Please check your connection and try again.";
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md text-center">
          <h1 className="font-heading font-bold text-xl text-slate-900 mb-2">We couldn't open this course</h1>
          <p className="text-sm text-slate-600 mb-6">{message}</p>
          <Link to="/learner/learning" className="inline-flex h-10 px-5 items-center rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500">
            Back to My Learning
          </Link>
        </div>
      </div>
    );
  }

  // --- Derived State & Handlers ---
  const module = transformedCourse.modules[currentModuleIdx] || { title: "", lessons: [] };
  const lesson = module.lessons[currentLessonIdx] || null;
  const totalLessons = allLessons.length || 1; // avoid division by zero
  const progressPercent = passedCourse ? 100 : Math.min(100, Math.round((completedLessons.size / totalLessons) * 100));

  const parseMin = (d) => parseInt(String(d).replace(/[^\d]/g, ""), 10) || 0;
  const remainingMin = allLessons
    .filter((l) => !completedLessons.has(l.id))
    .reduce((n, l) => n + parseMin(l.duration), 0);
  const estimatedTime = remainingMin >= 60 ? `${Math.floor(remainingMin / 60)}h ${remainingMin % 60}m` : `${remainingMin} min`;

  const isCurrentLessonCompleted = lesson ? (completedLessons.has(lesson.id) || passedCourse) : false;
  // Text lessons can be moved past freely; videos, documents and quizzes have to be finished first
  const needsFinishing = (l) =>
    l?.type === "VIDEO" || l?.type === "DOCUMENT" || (l?.type === "QUIZ" && l.questions?.length > 0);
  const isCurrentStepBlocked = needsFinishing(lesson) && !isCurrentLessonCompleted;
  const firstBlockedStepPos = allLessons.findIndex(
    (l) => needsFinishing(l) && !completedLessons.has(l.id) && !passedCourse
  );
  const lockedAfterIndex = firstBlockedStepPos === -1 ? Infinity : firstBlockedStepPos;

  const selectLesson = (mi, li) => {
    if (quizInProgress) {
      toast({ title: "Please finish the quiz first", description: "You cannot open another lesson until you have answered every question." });
      return;
    }
    const target = allLessons.find((l) => l._mi === mi && l._li === li);
    const targetIdx = allLessons.indexOf(target);
    if (target && !completedLessons.has(target.id) && targetIdx > lockedAfterIndex) {
      return;
    }
    setShowCertificate(false);
    setCurrentModuleIdx(mi);
    setCurrentLessonIdx(li);
  };

  const advanceToNextLesson = () => {
    let mi = currentModuleIdx;
    let li = currentLessonIdx + 1;
    while (mi < transformedCourse.modules.length) {
      if (transformedCourse.modules[mi]?.lessons[li]) {
        setShowCertificate(false);
        setCurrentModuleIdx(mi);
        setCurrentLessonIdx(li);
        return true;
      }
      mi += 1;
      li = 0;
    }
    return false;
  };

  /** Saves the current lesson as done and returns the updated list of finished lessons. */
  const saveCurrentLesson = (quizScore) => {
    const done = new Set(completedLessons);
    if (!lesson) return { done, saved: Promise.resolve() };
    done.add(lesson.id);
    setCompletedLessons(done);

    const saved = updateProgressMutation.mutateAsync({
      lesson_id: lesson.id,
      lesson_type: lesson.type,
      status: 'COMPLETED',
      ...(quizScore === undefined ? {} : { quiz_score: quizScore })
    });
    if (enrolmentData?.id && !passedCourse) {
      syncOverallProgressMutation.mutate(Math.min(100, Math.round((done.size / totalLessons) * 100)));
    }
    return { done, saved };
  };

  /** Asks the server to complete the course. It checks the saved lessons, so those have to arrive first. */
  const completeCourse = async (saved, score) => {
    if (passedCourse) {
      setShowCertificate(true);
      return;
    }
    if (!enrolmentData?.id || completeCourseMutation.isPending) return;
    try {
      await saved;
    } catch {
      return; // The learner has already been told
    }
    completeCourseMutation.mutate(score);
  };

  const isEveryLessonDone = (done) => allLessons.every((l) => done.has(l.id));

  const goToFirstUnfinished = (done) => {
    const next = allLessons.find((l) => !done.has(l.id));
    if (!next) return;
    setShowCertificate(false);
    setCurrentModuleIdx(next._mi);
    setCurrentLessonIdx(next._li);
    toast({ title: "Almost there", description: "Please finish this lesson to complete the course." });
  };

  const completeCurrentLesson = () => {
    if (!lesson || completedLessons.has(lesson.id)) return;
    const { done, saved } = saveCurrentLesson();
    // A failed save is reported by the mutation itself
    saved.catch(() => {});
    if (isEveryLessonDone(done) && !passedCourse) completeCourse(saved, lastQuizScore);
  };

  const finishCourse = () => {
    if (isCurrentStepBlocked) return;
    if (passedCourse) {
      setShowCertificate(true);
      return;
    }
    const alreadyDone = !lesson || completedLessons.has(lesson.id);
    const { done, saved } = alreadyDone
      ? { done: completedLessons, saved: Promise.resolve() }
      : saveCurrentLesson();
    saved.catch(() => {});
    if (isEveryLessonDone(done)) completeCourse(saved, lastQuizScore);
    else goToFirstUnfinished(done);
  };

  const markComplete = () => {
    if (!lesson || isCurrentStepBlocked) return;
    if (isLast) finishCourse();
    else completeCurrentLesson();
  };

  const goPrev = () => {
    if (showCertificate) {
      setShowCertificate(false);
      return;
    }
    let mi = currentModuleIdx, li = currentLessonIdx - 1;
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
    if (isCurrentStepBlocked) return;
    if (isLast) {
      finishCourse();
      return;
    }
    completeCurrentLesson();
    advanceToNextLesson();
  };

  const isFirst = currentModuleIdx === 0 && currentLessonIdx === 0;
  const isLast = Boolean(lesson) && allLessons[allLessons.length - 1]?.id === lesson.id;

  const onPassAssessment = (score = 100) => {
    setLastQuizScore(score);
    const { done, saved } = saveCurrentLesson(score);
    saved.catch(() => {});

    if (isEveryLessonDone(done)) completeCourse(saved, score);
    else if (isLast) goToFirstUnfinished(done);
    else advanceToNextLesson();
  };

  // Saved as soon as the last answer is in, so leaving the page never loses a result
  const onQuizResult = (score, passed) => {
    saveQuizResultMutation.mutate({
      lesson_id: lesson.id,
      lesson_type: lesson.type,
      status: passed ? 'COMPLETED' : 'IN_PROGRESS',
      quiz_score: score,
    });
  };

  // Right panel (notes / journal / resources) for every non-assessment lesson
  const showRightPanel = !showCertificate && lesson?.uiType !== "assessment";

  // Render the main content based on lesson type
  const renderMain = () => {
    if (!lesson) return <div className="p-8">No content available for this lesson.</div>;

    if (showCertificate) {
      return (
        <CertificateScreen
          course={{
            ...transformedCourse,
            cert_id: issuedCertificate?.id
              ? `CERT-${String(issuedCertificate.id).substring(0, 8).toUpperCase()}`
              : enrolmentData?.id
              ? `ENR-${String(enrolmentData.id).substring(0, 8).toUpperCase()}`
              : transformedCourse?.cert_id,
            issued_at: issuedCertificate?.issue_date || enrolmentData?.completed_date || undefined,
            expiry_date: issuedCertificate?.expiry_date || undefined,
          }}
          learnerName={learnerName}
          organisationName={
            enrolmentData?.course?.organization?.name ||
            enrolmentData?.organization?.name ||
            user?.organization?.name
          }
          organisationLogo={
            enrolmentData?.course?.organization?.certificate_logo_url ||
            enrolmentData?.course?.organization?.logo_url ||
            enrolmentData?.organization?.certificate_logo_url ||
            enrolmentData?.organization?.logo_url ||
            user?.organization?.certificate_logo_url ||
            user?.organization?.logo_url
          }
        />
      );
    }

    if (lesson.uiType === "assessment") {
      const wouldCompleteCourse =
        passedCourse ||
        completedLessons.size >= totalLessons - (isCurrentLessonCompleted ? 0 : 1);

      return (
        <CardAssessment
          key={lesson.id}
          attemptKey={
            enrolmentData?.id
              ? [enrolmentData.id, lesson.id, renewal?.expired_on].filter(Boolean).join(":")
              : null
          }
          onInProgressChange={setQuizInProgress}
          questions={lesson.questions || []}
          passMark={lesson.pass_mark || transformedCourse.pass_mark || 80}
          courseTitle={transformedCourse.title}
          isFinalStep={wouldCompleteCourse}
          alreadyCompleted={isCurrentLessonCompleted}
          onPass={onPassAssessment}
          onResult={onQuizResult}
          onContinue={() => {
            if (wouldCompleteCourse) {
              finishCourse();
            } else {
              advanceToNextLesson();
            }
          }}
        />
      );
    }
    return (
      <LessonContent
        lesson={lesson}
        onPrev={goPrev}
        onNext={goNext}
        isFirst={isFirst}
        isLast={isLast}
        isCompleted={isCurrentLessonCompleted}
        onMediaComplete={completeCurrentLesson}
      />
    );
  };

  return (
    <div className="flex h-screen supports-[height:100dvh]:h-[100dvh] overflow-hidden bg-slate-50">
      <CourseSidebar
        course={transformedCourse}
        currentModuleIdx={currentModuleIdx}
        currentLessonIdx={currentLessonIdx}
        completedLessons={completedLessons}
        lockedAfterIndex={lockedAfterIndex}
        onSelect={selectLesson}
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
      />
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <CourseTopBar
          courseTitle={transformedCourse.title}
          moduleTitle={module.title}
          lessonTitle={lesson?.title}
          progressPercent={progressPercent}
          estimatedTime={estimatedTime}
          isFirst={isFirst || quizInProgress}
          isLast={isLast}
          isCompleted={isCurrentLessonCompleted}
          disableNext={isCurrentStepBlocked || showCertificate || quizInProgress}
          disableMarkComplete={isCurrentStepBlocked}
          lockLabel={lesson?.type === "DOCUMENT" ? "Scroll PDF to End" : lesson?.type === "QUIZ" ? "Pass the Quiz" : "Watch Full Video"}
          onPrev={goPrev}
          onNext={goNext}
          onMarkComplete={markComplete}
          onOpenMenu={() => setMenuOpen(true)}
          onOpenNotes={showRightPanel ? () => setNotesOpen(true) : undefined}
        />
        <div className="flex flex-1 overflow-hidden">
          <div className="flex flex-1 min-w-0 overflow-hidden">{renderMain()}</div>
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
  );
}