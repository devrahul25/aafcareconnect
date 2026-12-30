// @ts-nocheck
import { useState, useMemo, useEffect } from "react";
import { CheckCircle2, XCircle, RotateCcw, Award, ArrowRight, Sparkles, Zap, Brain } from "lucide-react";
import confetti from "canvas-confetti";
import CircularProgress from "./CircularProgress";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// One question: choose an answer, confirm it, then see the explanation. A submitted answer is final.
function QuestionCard({ q, qi, total, onSubmit, onContinue }) {
  const [selected, setSelected] = useState(null);
  const [answered, setAnswered] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const correct = answered && selected === q.correct;
  const isLastQuestion = qi + 1 >= total;

  const submitAnswer = () => {
    if (answered || selected === null) return;
    const isCorrect = selected === q.correct;
    setAnswered(true);
    onSubmit(isCorrect);
    if (isCorrect) {
      confetti({ particleCount: 40, spread: 60, origin: { y: 0.6 }, colors: ["#2563eb", "#10b981", "#f59e0b"] });
    }
  };

  return (
    <div className="flex-1 flex flex-col overflow-y-auto p-4 sm:p-6 bg-slate-50">
      <div className="max-w-2xl mx-auto w-full space-y-5 animate-fade-in">
        {/* Progress header */}
        <div className="flex items-center gap-3">
          <CircularProgress value={Math.round((qi / total) * 100)} size={44} />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-blue-600">Question {qi + 1} of {total}</p>
            <p className="text-xs text-slate-400">Final Assessment</p>
          </div>
        </div>

        {/* Question card */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-gradient-to-r from-slate-900 to-blue-950 p-5">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-blue-600/30 flex items-center justify-center flex-shrink-0 mt-0.5">
                <Brain size={16} className="text-blue-300" />
              </div>
              <p className="text-white font-semibold text-base leading-relaxed">{q.q}</p>
            </div>
          </div>

          {/* Answer options */}
          <div className="p-4 space-y-2.5">
            {q.options.map((opt, oi) => {
              const isSelected = selected === oi;
              const isCorrectOpt = oi === q.correct;
              let cls = "bg-white border-slate-200 text-slate-700 hover:border-blue-300 hover:bg-blue-50 cursor-pointer";
              if (answered) {
                if (isCorrectOpt) cls = "bg-emerald-50 border-emerald-400 text-emerald-900";
                else if (isSelected) cls = "bg-red-50 border-red-400 text-red-900";
                else cls = "bg-white border-slate-100 text-slate-400 opacity-60";
              } else if (isSelected) {
                cls = "bg-blue-50 border-blue-400 text-blue-900";
              }

              return (
                <button
                  key={oi}
                  onClick={() => setSelected(oi)}
                  aria-pressed={isSelected}
                  disabled={answered}
                  className={`w-full text-left text-sm font-medium px-4 py-3.5 rounded-xl border-2 flex items-center gap-3 transition-all duration-200 ${cls}`}
                >
                  <span className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 text-[11px] font-bold ${
                    answered && isCorrectOpt ? "border-emerald-500 bg-emerald-500 text-white" :
                    answered && isSelected ? "border-red-500 bg-red-500 text-white" :
                    isSelected ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300 text-slate-400"
                  }`}>
                    {answered && isCorrectOpt ? <CheckCircle2 size={13} /> :
                     answered && isSelected && !isCorrectOpt ? <XCircle size={13} /> :
                     String.fromCharCode(65 + oi)}
                  </span>
                  {opt}
                </button>
              );
            })}
          </div>
        </div>

        {!answered && (
          <button
            onClick={() => setConfirming(true)}
            disabled={selected === null}
            className="w-full h-11 text-sm font-semibold bg-blue-600 text-white rounded-xl hover:bg-blue-500 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors"
          >
            Next <ArrowRight size={14} />
          </button>
        )}

        <AlertDialog open={confirming} onOpenChange={setConfirming}>
          <AlertDialogContent className="max-w-[calc(100%-2rem)] sm:max-w-md rounded-xl">
            <AlertDialogHeader>
              <AlertDialogTitle>Are you ready to submit your answer?</AlertDialogTitle>
              <AlertDialogDescription>
                Once you have submitted it, you cannot change your answer or go back to this question.
              </AlertDialogDescription>
            </AlertDialogHeader>
            {selected !== null && (
              <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-4 py-3">
                Your answer: <span className="font-semibold text-slate-900">{q.options[selected]}</span>
              </p>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel>Not yet</AlertDialogCancel>
              <AlertDialogAction onClick={submitAnswer} className="bg-blue-600 text-white hover:bg-blue-500">
                Submit answer
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* AI Feedback */}
        {answered && (
          <div className={`rounded-2xl p-4 border animate-fade-in ${correct ? "bg-emerald-50 border-emerald-200" : "bg-amber-50 border-amber-200"}`}>
            <div className="flex items-start gap-3">
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${correct ? "bg-emerald-500" : "bg-amber-500"}`}>
                <Sparkles size={14} className="text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-xs font-bold uppercase tracking-wider mb-1.5 ${correct ? "text-emerald-700" : "text-amber-700"}`}>
                  AI Coach · {correct ? "Well done!" : "Learning moment"}
                </p>
                <p className="text-sm text-slate-700 leading-relaxed">{q.explanation}</p>
              </div>
            </div>
            <button
              onClick={onContinue}
              className={`mt-3 w-full h-10 text-sm font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors ${correct ? "bg-emerald-600 text-white hover:bg-emerald-500" : "bg-amber-500 text-white hover:bg-amber-400"}`}
            >
              {isLastQuestion ? "See Results" : "Continue"} <ArrowRight size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// Results screen
function ResultsScreen({ score, total, passMark, isFinalStep = true, onRetry, onPass }) {
  const pct = total > 0 ? Math.round((score / total) * 100) : 100;
  const passed = pct >= passMark;

  useMemo(() => {
    if (passed) {
      setTimeout(() => confetti({ particleCount: 150, spread: 100, origin: { y: 0.4 }, colors: ["#2563eb", "#10b981", "#f59e0b", "#8b5cf6"] }), 100);
    }
  }, []);

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-4 sm:p-6">
      <div className="max-w-xl mx-auto space-y-5 animate-fade-in">
        <div className={`card p-5 sm:p-8 text-center ${passed ? "border-emerald-200" : "border-slate-200"}`}>
          <div className="flex justify-center mb-5">
            <CircularProgress value={pct} size={96} stroke={7} />
          </div>
          <h2 className="font-heading font-bold text-2xl text-slate-900 mb-1">
            {passed ? "🎉 You passed!" : "Keep going — you've got this"}
          </h2>
          <p className="text-slate-500 text-sm mb-4">
            <span className="font-bold text-slate-900">{score} / {total}</span> correct · Pass mark {passMark}%
          </p>
          {passed ? (
            <div className="flex items-center justify-center gap-2 text-sm font-semibold text-emerald-700 bg-emerald-50 rounded-xl px-4 py-2.5 mb-4">
              <Award size={16} />{" "}
              {isFinalStep
                ? <>Certificate ready to download · <Zap size={14} className="text-amber-500" /> +300 XP earned</>
                : "Quiz passed! Continue to the next step."}
            </div>
          ) : (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm text-amber-700 mb-4">
              Review the modules on questions you missed, then retake. You need {passMark - pct}% more to pass.
            </div>
          )}
          <div className="flex gap-3">
            {!passed && (
              <button onClick={onRetry} className="flex-1 h-10 text-sm font-semibold bg-white border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-2 transition-colors">
                <RotateCcw size={14} /> Try Again
              </button>
            )}
            {passed && (
              <button onClick={() => onPass && onPass(pct)} className="flex-1 h-10 text-sm font-semibold bg-blue-600 text-white rounded-xl hover:bg-blue-500 flex items-center justify-center gap-2 transition-colors">
                {isFinalStep ? "Get Certificate" : "Continue to Next Lesson"} <ArrowRight size={14} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// An attempt is kept in the browser, so leaving or refreshing the page cannot reopen a submitted question
const attemptStorageKey = (attemptKey) => `quiz-attempt:${attemptKey}`;

function readAttempt(attemptKey, signature) {
  if (!attemptKey) return null;
  try {
    const saved = JSON.parse(localStorage.getItem(attemptStorageKey(attemptKey)));
    // Questions edited since then make the old attempt meaningless
    return saved?.signature === signature && Array.isArray(saved.results) && saved.results.length > 0 ? saved : null;
  } catch {
    return null;
  }
}

function writeAttempt(attemptKey, attempt) {
  if (!attemptKey) return;
  try {
    if (attempt) localStorage.setItem(attemptStorageKey(attemptKey), JSON.stringify(attempt));
    else localStorage.removeItem(attemptStorageKey(attemptKey));
  } catch {
    // Storage is full or turned off: the quiz still works, it just cannot be resumed
  }
}

function randomise(questions) {
  return shuffle(questions).map((q) => {
    const rawOpts = Array.isArray(q.options) ? q.options : [];
    const shuffled = shuffle(rawOpts.map((text, idx) => ({ text, originalIdx: idx })));
    return {
      q: q.q || "Question",
      explanation: q.explanation || "",
      options: shuffled.map((o) => o.text),
      correct: shuffled.findIndex((o) => o.originalIdx === q.correct),
    };
  });
}

// Main export — replaces FinalAssessment
export default function CardAssessment({
  questions,
  passMark,
  courseTitle,
  isFinalStep = true,
  alreadyCompleted = false,
  attemptKey = null,
  onPass,
  onContinue,
  onInProgressChange,
}) {
  const safeQuestions = Array.isArray(questions) ? questions.filter(Boolean) : [];
  const signature = JSON.stringify(safeQuestions);
  const [saved] = useState(() => readAttempt(attemptKey, signature));
  const [randomised, setRandomised] = useState(() => saved?.questions || randomise(safeQuestions));
  const [results, setResults] = useState(() => saved?.results || []); // one boolean per submitted answer
  const [current, setCurrent] = useState(results.length);
  const [retaking, setRetaking] = useState(() => Boolean(saved) && results.length < randomised.length);
  const done = randomised.length > 0 && current >= randomised.length;

  // The course player keeps the learner on the quiz between the first answer and the results
  const inProgress = results.length > 0 && !done;
  useEffect(() => {
    onInProgressChange?.(inProgress);
    return () => onInProgressChange?.(false);
  }, [inProgress, onInProgressChange]);

  const submitAnswer = (isCorrect) => {
    const next = [...results, isCorrect];
    setResults(next);
    writeAttempt(attemptKey, { signature, questions: randomised, results: next });
  };

  const retry = () => {
    writeAttempt(attemptKey, null);
    setRandomised(randomise(safeQuestions));
    setResults([]);
    setCurrent(0);
    setRetaking(true);
  };

  if (alreadyCompleted && !retaking) {
    return (
      <div className="flex-1 overflow-y-auto bg-slate-50 p-4 sm:p-6">
        <div className="max-w-xl mx-auto">
          <div className="card p-5 sm:p-8 text-center border-emerald-200">
            <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 size={30} />
            </div>
            <h2 className="font-heading font-bold text-xl text-slate-900 mb-1">Quiz Already Passed</h2>
            <p className="text-sm text-slate-500 mb-6">
              You have completed this assessment for <span className="font-semibold text-slate-700">{courseTitle}</span>.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={retry}
                className="flex-1 h-10 text-sm font-semibold bg-white border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-2 transition-colors"
              >
                <RotateCcw size={14} /> Retake Quiz
              </button>
              <button
                type="button"
                onClick={() => (onContinue ? onContinue() : onPass && onPass(100))}
                className="flex-1 h-10 text-sm font-semibold bg-blue-600 text-white rounded-xl hover:bg-blue-500 flex items-center justify-center gap-2 transition-colors"
              >
                {isFinalStep ? "View Certificate" : "Continue to Next Lesson"} <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (done) {
    const score = results.filter(Boolean).length;
    return (
      <ResultsScreen
        score={score}
        total={randomised.length}
        passMark={passMark}
        isFinalStep={isFinalStep}
        onRetry={retry}
        onPass={onPass}
      />
    );
  }

  const activeQuestion = randomised[current];
  if (!activeQuestion) {
    return (
      <div className="flex-1 overflow-y-auto bg-slate-50 p-4 sm:p-6">
        <div className="max-w-xl mx-auto">
          <div className="card p-5 sm:p-8 text-center border-slate-200">
            <div className="w-14 h-14 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 size={30} />
            </div>
            <h2 className="font-heading font-bold text-xl text-slate-900 mb-1">No Questions in This Quiz</h2>
            <p className="text-sm text-slate-500 mb-6">
              This assessment has no questions configured yet. You can continue to the next step.
            </p>
            <button
              type="button"
              onClick={() => (onPass ? onPass(100) : onContinue && onContinue())}
              className="h-10 px-6 text-sm font-semibold bg-blue-600 text-white rounded-xl hover:bg-blue-500 inline-flex items-center justify-center gap-2 transition-colors"
            >
              {isFinalStep ? "Get Certificate" : "Continue to Next Lesson"} <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <QuestionCard
      key={current}
      q={activeQuestion}
      qi={current}
      total={randomised.length}
      onSubmit={submitAnswer}
      onContinue={() => setCurrent(current + 1)}
    />
  );
}