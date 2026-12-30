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
        <div className="h-52 animate-pulse rounded-3xl bg-slate-200" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-36 animate-pulse rounded-2xl bg-slate-200/70" />)}
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="h-72 animate-pulse rounded-2xl bg-slate-200/70 lg:col-span-2" />
          <div className="h-72 animate-pulse rounded-2xl bg-slate-200/70" />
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
    <div className="flex flex-shrink-0 items-center gap-1">
      <div className="relative h-36 w-36">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="60" cy="60" r={RADIUS} fill="none" stroke="rgb(255 255 255 / 0.12)" strokeWidth="9" />
          {percent > 0 && (
            <motion.circle
              cx="60" cy="60" r={RADIUS} fill="none" stroke="#34d399" strokeWidth="9" strokeLinecap="round"
              strokeDasharray={LENGTH}
              initial={{ strokeDashoffset: reduced ? offset : LENGTH }}
              animate={{ strokeDashoffset: offset }}
              transition={{ duration: reduced ? 0 : 1.2, ease: [0.22, 1, 0.36, 1], delay: reduced ? 0 : 0.2 }}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <p className="font-heading text-3xl font-bold leading-none text-white tabular-nums">
            <CountUp value={percent} suffix="%" />
          </p>
          <p className="mt-1 text-xs text-slate-300">{label}</p>
        </div>
      </div>
      <InfoHint label={label}>{hint}</InfoHint>
    </div>
  );
}

const greeting = () => {
  const hour = Number(new Date().toLocaleString("en-GB", { timeZone: "Europe/London", hour: "2-digit", hourCycle: "h23" }));
  if (hour < 12) return "Good morning";
  return hour < 17 ? "Good afternoon" : "Good evening";
};

/** The dark panel at the top: who you are, the one sentence that matters and the main action. */
export function DashboardHero({ name, context, summary, action, secondary, ring }) {
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return (
    <motion.section
      variants={rise}
      className="relative overflow-hidden rounded-3xl bg-slate-900 px-5 py-6 text-white sm:px-8 sm:py-8"
      style={{ backgroundImage: "radial-gradient(90% 140% at 100% 0%, rgb(37 99 235 / 0.45) 0%, rgb(15 23 42 / 0) 60%)" }}
    >
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0 max-w-2xl">
          <p className="text-sm text-slate-300">{context ? `${context}, ${today}` : today}</p>
          <h1 className="mt-1 font-heading text-2xl font-bold tracking-tight sm:text-3xl">
            {greeting()}{name ? `, ${name}` : ""}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-slate-200">{summary}</p>
          {(action || secondary) && (
            <div className="mt-6 flex flex-wrap gap-3">
              {action && (
                <Link to={action.to} className="group inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-slate-900 transition-[background-color,transform] hover:bg-blue-50 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900">
                  {action.label}
                  <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
                </Link>
              )}
              {secondary && (
                <Link to={secondary.to} className="inline-flex h-11 items-center rounded-xl border border-white/25 px-5 text-sm font-semibold text-white transition-[background-color,transform] hover:bg-white/10 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                  {secondary.label}
                </Link>
              )}
            </div>
          )}
        </div>
        {ring && <Ring {...ring} />}
      </div>
    </motion.section>
  );
}
