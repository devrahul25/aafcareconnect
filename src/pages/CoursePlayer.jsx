import React, { useState, useMemo, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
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
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const learnerName = user?.full_name || "Foster Carer";

  // 1. Fetch Enrolment & Course Data securely
  const { data: enrolmentData, isLoading, error } = useQuery({
    queryKey: ['learner-course', courseId],
    queryFn: () => apiClient.get(`/course-enrolments/course/${courseId}/learner-view`).then(res => res.data.data),
    retry: false,
    onError: (err) => {
      const errorData = err.response?.data?.error;
      const errorMsg = typeof errorData === 'string' ? errorData : errorData?.message || "You don't have access to this course.";
      toast({
        title: "Access Denied",
        description: errorMsg,
        variant: "destructive"
      });
      navigate('/learner/learning');
    }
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
  const [panel, setPanel] = useState({ notes: "", learned: "", practice: "" });

  // Initialize completed lessons from backend data on load
  useEffect(() => {
    if (enrolmentData?.lesson_progress) {
      const completedIds = enrolmentData.lesson_progress
        .filter(p => p.status === 'COMPLETED')
        .map(p => p.lesson_id);
      setCompletedLessons(new Set(completedIds));
      
      if (enrolmentData.status === 'COMPLETED') {
        setPassedCourse(true);
      }
    }
  }, [enrolmentData]);

  // 4. API Mutations for Progress
  const updateProgressMutation = useMutation({
    mutationFn: (data) => apiClient.post(`/course-enrolments/course/${courseId}/lesson-progress`, data)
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
      queryClient.invalidateQueries({ queryKey: ['learner-course', courseId] });
      queryClient.invalidateQueries({ queryKey: ['learner-enrolments'] });
      queryClient.invalidateQueries({ queryKey: ['course-enrolments'] });
      queryClient.invalidateQueries({ queryKey: ['learner-certificates'] });
      queryClient.invalidateQueries({ queryKey: ['cpd-certificates'] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast({ title: "Congratulations!", description: "You have completed the course and earned your certificate." });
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
    return null; // Handled by onError redirect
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
  const isCurrentStepBlocked = Boolean(
    (lesson?.type === "VIDEO" || lesson?.type === "DOCUMENT") && !isCurrentLessonCompleted
  );
  const firstBlockedStepPos = allLessons.findIndex(
    (l) => (l.type === "VIDEO" || l.type === "DOCUMENT") && !completedLessons.has(l.id) && !passedCourse
  );
  const lockedAfterIndex = firstBlockedStepPos === -1 ? Infinity : firstBlockedStepPos;

  const selectLesson = (mi, li) => {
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

  const completeCurrentLesson = () => {
    if (!lesson || completedLessons.has(lesson.id)) return;

    // Optimistic UI Update
    const newSet = new Set(completedLessons).add(lesson.id);
    setCompletedLessons(newSet);

    const newProgress = Math.min(100, Math.round((newSet.size / totalLessons) * 100));

    // Sync to backend
    updateProgressMutation.mutate({
      lesson_id: lesson.id,
      lesson_type: lesson.type,
      status: 'COMPLETED'
    });

    if (enrolmentData?.id) {
      syncOverallProgressMutation.mutate(newProgress);
    }

    if (newSet.size >= totalLessons && !passedCourse) {
      setPassedCourse(true);
      if (enrolmentData?.id) {
        completeCourseMutation.mutate(lastQuizScore);
      }
    }
  };

  const finishCourse = () => {
    if (isCurrentStepBlocked) return;
    if (lesson && !completedLessons.has(lesson.id)) {
      const newSet = new Set(completedLessons).add(lesson.id);
      setCompletedLessons(newSet);
      const newProgress = Math.min(100, Math.round((newSet.size / totalLessons) * 100));

      updateProgressMutation.mutate({
        lesson_id: lesson.id,
        lesson_type: lesson.type,
        status: 'COMPLETED'
      });

      if (enrolmentData?.id) {
        syncOverallProgressMutation.mutate(newProgress);
      }

      if (newSet.size >= totalLessons && !passedCourse) {
        setPassedCourse(true);
        if (enrolmentData?.id) {
          completeCourseMutation.mutate(lastQuizScore);
        }
      }
    } else if (!passedCourse && completedLessons.size >= totalLessons) {
      setPassedCourse(true);
      if (enrolmentData?.id) {
        completeCourseMutation.mutate(lastQuizScore);
      }
    }
    setShowCertificate(true);
  };

  const markComplete = () => {
    if (!lesson || isCurrentStepBlocked) return;
    completeCurrentLesson();
    if (isLast) {
      setShowCertificate(true);
    }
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
    advanceToNextLesson();
  };

  const isFirst = currentModuleIdx === 0 && currentLessonIdx === 0;
  const isLast = currentModuleIdx === transformedCourse.modules.length - 1 && currentLessonIdx === module.lessons.length - 1;

  const onPassAssessment = async (score = 100) => {
    setLastQuizScore(score);

    const newSet = new Set(completedLessons);
    if (lesson) {
      newSet.add(lesson.id);
      setCompletedLessons(newSet);
      updateProgressMutation.mutate({
        lesson_id: lesson.id,
        lesson_type: lesson.type,
        status: 'COMPLETED',
        quiz_score: score
      });
    }

    const newProgress = Math.min(100, Math.round((newSet.size / totalLessons) * 100));
    if (enrolmentData?.id) {
      syncOverallProgressMutation.mutate(newProgress);
    }

    const allDone = newSet.size >= totalLessons;
    if (allDone || isLast) {
      setPassedCourse(true);
      setShowCertificate(true);
      if (enrolmentData?.id) {
        completeCourseMutation.mutate(score);
      }
    } else {
      advanceToNextLesson();
    }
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
        isLast ||
        completedLessons.size >= totalLessons - (isCurrentLessonCompleted ? 0 : 1);

      return (
        <CardAssessment
          key={lesson.id}
          questions={lesson.questions || []}
          passMark={lesson.pass_mark || transformedCourse.pass_mark || 80}
          courseTitle={transformedCourse.title}
          isFinalStep={wouldCompleteCourse}
          alreadyCompleted={isCurrentLessonCompleted}
          onPass={onPassAssessment}
          onContinue={() => {
            if (wouldCompleteCourse) {
              setPassedCourse(true);
              setShowCertificate(true);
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
    <div className="flex h-screen overflow-hidden bg-slate-50">
      <CourseSidebar
        course={transformedCourse}
        currentModuleIdx={currentModuleIdx}
        currentLessonIdx={currentLessonIdx}
        completedLessons={completedLessons}
        lockedAfterIndex={lockedAfterIndex}
        onSelect={selectLesson}
      />
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <CourseTopBar
          courseTitle={transformedCourse.title}
          moduleTitle={module.title}
          lessonTitle={lesson?.title}
          progressPercent={progressPercent}
          estimatedTime={estimatedTime}
          isFirst={isFirst}
          isLast={isLast}
          isCompleted={isCurrentLessonCompleted}
          disableNext={isCurrentStepBlocked || showCertificate}
          disableMarkComplete={isCurrentStepBlocked}
          lockLabel={lesson?.type === "DOCUMENT" ? "Scroll PDF to End" : "Watch Full Video"}
          onPrev={goPrev}
          onNext={goNext}
          onMarkComplete={markComplete}
        />
        <div className="flex flex-1 overflow-hidden">
          <div className="flex flex-1 min-w-0 overflow-hidden">{renderMain()}</div>
          {showRightPanel && (
            <LearningPanel
              lesson={lesson}
              panel={panel}
              setPanel={setPanel}
              courseResources={transformedCourse.resources || []}
            />
          )}
        </div>
      </div>
    </div>
  );
}