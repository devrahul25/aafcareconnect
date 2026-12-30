import { Link } from "react-router-dom";
import { MotionConfig, motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, ArrowRight, RefreshCw } from "lucide-react";
import CountUp from "./CountUp";
import InfoHint from "./InfoHint";
import { rise, stagger } from "./motion";

/** Page frame: placeholders while loading, a retry button when the figures cannot be loaded. */
export function DashboardShell({ query, children }) {
  const frame = "mx-auto max-w-[1440px] space-y-4 p-4 sm:space-y-6 sm:p-6";

  if (query?.isPending) {
    return (
      <div className={frame} role="status" aria-label="Loading your dashboard">
        <div className="h-56 animate-pulse rounded-3xl bg-slate-200" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-44 animate-pulse rounded-3xl bg-slate-200/70" />)}
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="h-72 animate-pulse rounded-3xl bg-slate-200/70 lg:col-span-2" />
          <div className="h-72 animate-pulse rounded-3xl bg-slate-200/70" />
        </div>
      </div>
    );
  }

  // Old figures are better than none, so the error shows only when there is nothing to display
  if (query && !query.data) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
        <AlertTriangle size={32} className="mb-3 text-amber-500" />
        <h1 className="font-heading text-lg font-bold text-slate-900">We could not load your figures</h1>
        <p className="mt-1 max-w-sm text-sm text-slate-600">Please check your connection and try again. Nothing has been lost.</p>
        <button
          type="button"
          onClick={() => query.refetch()}
          disabled={query.isFetching}
          className="mt-5 flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-[background-color,transform] hover:bg-blue-700 active:scale-[0.97] disabled:opacity-60"
        >
          <RefreshCw size={15} className={query.isFetching ? "animate-spin" : ""} /> Try again
        </button>
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <motion.div initial="hidden" animate="show" variants={stagger} className={frame}>
        {children}
      </motion.div>
    </MotionConfig>
  );
}

const RADIUS = 52;
const LENGTH = 2 * Math.PI * RADIUS;

function Ring({ percent, label, hint }) {
  const reduced = useReducedMotion();
  const offset = LENGTH * (1 - (percent ?? 0) / 100);
  return (
    <div className="relative flex flex-shrink-0 items-center justify-center rounded-3xl bg-slate-900 p-6 text-white md:w-60">
      <div className="relative h-40 w-40">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="60" cy="60" r={RADIUS} fill="none" stroke="rgb(255 255 255 / 0.14)" strokeWidth="11" />
          {percent > 0 && (
            <motion.circle
              cx="60" cy="60" r={RADIUS} fill="none" stroke="#f6c453" strokeWidth="11" strokeLinecap="round"
              strokeDasharray={LENGTH}
              initial={{ strokeDashoffset: reduced ? offset : LENGTH }}
              animate={{ strokeDashoffset: offset }}
              transition={{ duration: reduced ? 0 : 1.2, ease: [0.22, 1, 0.36, 1], delay: reduced ? 0 : 0.2 }}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <p className="font-display text-4xl leading-none"><CountUp value={percent} suffix="%" /></p>
          <p className="mt-1.5 text-sm text-slate-300">{label}</p>
        </div>
      </div>
      <span className="absolute right-4 top-4"><InfoHint label={label} onDark>{hint}</InfoHint></span>
    </div>
  );
}

/** A quiet street of homes along the bottom of the welcome panel. */
const Homes = () => (
  <svg viewBox="0 0 420 120" aria-hidden="true" className="pointer-events-none absolute bottom-0 right-0 hidden h-28 xl:block">
    <circle cx="352" cy="26" r="15" fill="#f6c453" />
    <path d="M0 120c60-34 120-38 190-20s150 6 230-24v44z" fill="#b9d6ea" />
    <path d="M58 112V72l28-24 28 24v40z" fill="#fff" /><path d="M50 76l36-31 36 31" fill="none" stroke="#1b63b5" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M79 112V90h14v22z" fill="#10263f" />
    <path d="M150 116V58l36-30 36 30v58z" fill="#10263f" /><path d="M141 62l45-38 45 38" fill="none" stroke="#569bd0" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M165 68h14v14h-14zM193 68h14v14h-14z" fill="#f6c453" /><path d="M178 116V94h16v22z" fill="#e3eef5" />
    <path d="M264 112V80l25-21 25 21v32z" fill="#fff" /><path d="M257 83l32-27 32 27" fill="none" stroke="#10263f" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M282 88h14v14h-14z" fill="#f6c453" />
    <path d="M136 116V98M340 104V88" stroke="#10263f" strokeWidth="4" /><circle cx="136" cy="90" r="13" fill="#569bd0" /><circle cx="340" cy="80" r="13" fill="#569bd0" />
  </svg>
);

const greeting = () => {
  const hour = Number(new Date().toLocaleString("en-GB", { timeZone: "Europe/London", hour: "2-digit", hourCycle: "h23" }));
  if (hour < 12) return "Good morning";
  return hour < 17 ? "Good afternoon" : "Good evening";
};

/** The panel at the top: who you are, the one sentence that matters and the main action. */
export function DashboardHero({ name, context, summary, action, secondary, ring }) {
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const button = "inline-flex h-12 items-center gap-2 rounded-full px-6 text-sm font-semibold transition-[background-color,transform] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2";
  return (
    <motion.section variants={rise} className="flex flex-col gap-3 sm:gap-4 md:flex-row">
      <div className="relative min-w-0 flex-1 overflow-hidden rounded-3xl bg-[#d5e7f3] px-6 py-7 sm:px-9 sm:py-9">
        {(action || secondary) && <Homes />}
        <p className="text-sm text-slate-700">{context ? `${context}, ${today}` : today}</p>
        <h1 className="mt-2 font-display text-3xl font-normal leading-tight text-slate-900 sm:text-[2.6rem]">
          {greeting()}{name ? `, ${name}` : ""}
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-700">{summary}</p>
        {(action || secondary) && (
          <div className="relative mt-7 flex flex-wrap gap-3">
            {action && (
              <Link to={action.to} className={`group bg-slate-900 text-white hover:bg-blue-700 ${button}`}>
                {action.label}
                <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
              </Link>
            )}
            {secondary && <Link to={secondary.to} className={`bg-white/70 text-slate-900 hover:bg-white ${button}`}>{secondary.label}</Link>}
          </div>
        )}
      </div>
      {ring && <Ring {...ring} />}
    </motion.section>
  );
}
