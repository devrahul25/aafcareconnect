import { useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, CheckCircle2, ChevronRight, Clock, Info, Table2, BarChart3 } from "lucide-react";
import InfoHint from "./InfoHint";
import { rise } from "./motion";
import { COURSE_STATES, formatPercent, timeAgo } from "@/lib/training";

/** White box with a heading. With `table`, its figures can also be read as a table. */
export function Panel({ title, subtitle, hint, link, table, className = "", children }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <motion.section variants={rise} className={`flex min-w-0 flex-col rounded-3xl bg-white p-5 sm:p-7 ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-normal text-slate-900">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-slate-600">{subtitle}</p>}
        </div>
        <div className="flex flex-shrink-0 items-center gap-3">
          {link && (
            <Link to={link.to} className="text-sm font-semibold text-blue-700 hover:underline">
              {link.label}
            </Link>
          )}
          {table?.rows.length > 0 && (
            <button
              type="button"
              onClick={() => setAsTable((v) => !v)}
              aria-pressed={asTable}
              className="flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-800"
            >
              {asTable ? <BarChart3 size={14} /> : <Table2 size={14} />} {asTable ? "Chart" : "Table"}
            </button>
          )}
          <InfoHint label={title}>{hint}</InfoHint>
        </div>
      </div>
      {asTable && table ? (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-slate-600">
              {table.columns.map((c, i) => <th key={c.key} className={`py-2 font-medium ${i ? "text-right" : ""}`}>{c.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row) => (
              <tr key={row[table.columns[0].key]} className="border-b border-slate-100 last:border-0">
                {table.columns.map((c, i) => (
                  <td key={c.key} className={`py-2 ${i ? "text-right tabular-nums text-slate-700" : "font-medium text-slate-900"}`}>{row[c.key]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        children
      )}
    </motion.section>
  );
}

export function EmptyState({ title, text, action }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-10 text-center">
      <p className="text-sm font-semibold text-slate-800">{title}</p>
      <p className="mt-1 max-w-xs text-sm text-slate-600">{text}</p>
      {action && (
        <Link to={action.to} className="mt-4 inline-flex h-10 items-center rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition-[background-color,transform] hover:bg-blue-700 active:scale-[0.97]">
          {action.label}
        </Link>
      )}
    </div>
  );
}

const STEP_TONES = {
  urgent: { icon: AlertTriangle, row: "bg-red-50 hover:bg-red-100", className: "text-red-700" },
  soon: { icon: Clock, row: "bg-[#fef5dd] hover:bg-[#fdebc0]", className: "text-amber-800" },
  info: { icon: Info, row: "bg-blue-50 hover:bg-blue-100", className: "text-blue-700" },
};

/** What to do next, most urgent first. */
export function NextSteps({ steps, allClear, className }) {
  const shown = steps.slice(0, 5);
  return (
    <Panel title="What to do next" subtitle={shown.length ? "Most urgent first" : undefined} className={className}>
      {shown.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
          <CheckCircle2 size={32} className="mb-3 text-emerald-600" />
          <p className="text-sm font-semibold text-slate-800">All up to date</p>
          <p className="mt-1 max-w-xs text-sm text-slate-600">{allClear}</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {shown.map((step) => {
            const tone = STEP_TONES[step.tone];
            const Icon = tone.icon;
            // Without a page to open, a step is only information
            const Row = step.to ? Link : "div";
            return (
              <li key={step.title}>
                <Row {...(step.to && { to: step.to })} className={`group flex min-h-[60px] items-center gap-3 rounded-2xl px-3.5 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${tone.row}`}>
                  <Icon size={18} className={`flex-shrink-0 ${tone.className}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-slate-900">{step.title}</span>
                    <span className="block text-sm text-slate-600">{step.text}</span>
                  </span>
                  {step.to && <ChevronRight size={16} className="flex-shrink-0 text-slate-600 transition-transform group-hover:translate-x-0.5" />}
                </Row>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

const DONUT = { radius: 46, length: 2 * Math.PI * 46, gap: 2.5 };

/** All assigned courses in one ring, split by where they stand. The list beside it has the exact figures. */
export function CourseStatesPanel({ states, total, link, className }) {
  const reduced = useReducedMotion();
  let start = 0;
  const parts = Object.entries(COURSE_STATES)
    .filter(([key]) => states[key] > 0)
    .map(([key, s]) => {
      const size = (states[key] / total) * DONUT.length;
      const part = { key, color: s.color, start, size };
      start += size;
      return part;
    });
  const gap = parts.length > 1 ? DONUT.gap : 0;
  return (
    <Panel title="Where the courses stand" link={total ? link : undefined} className={className}>
      {total === 0 ? (
        <EmptyState title="No courses assigned yet" text="Once courses are assigned, you will see here how many are done, in progress or overdue for renewal." />
      ) : (
        <>
          <div className="relative mx-auto h-40 w-40">
            <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true">
              {parts.map((part) => (
                <motion.circle
                  key={part.key}
                  cx="60" cy="60" r={DONUT.radius} fill="none" stroke={part.color} strokeWidth="15"
                  strokeDashoffset={-part.start}
                  initial={{ strokeDasharray: reduced ? `${Math.max(part.size - gap, 1)} ${DONUT.length}` : `0 ${DONUT.length}` }}
                  animate={{ strokeDasharray: `${Math.max(part.size - gap, 1)} ${DONUT.length}` }}
                  transition={{ duration: reduced ? 0 : 0.8, ease: [0.22, 1, 0.36, 1], delay: reduced ? 0 : 0.15 }}
                />
              ))}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <p className="font-display text-3xl leading-none text-slate-900">{total}</p>
              <p className="mt-1 text-xs text-slate-600">assigned</p>
            </div>
          </div>
          <dl className="mt-6 space-y-2.5">
            {Object.entries(COURSE_STATES).map(([key, s]) => (
              <div key={key} className="flex items-center gap-3 text-sm">
                <span className="h-3 w-3 flex-shrink-0 rounded" style={{ backgroundColor: s.color }} />
                <dt className="flex-1 text-slate-700">{s.label}</dt>
                <dd className="font-semibold tabular-nums text-slate-900">{states[key]}</dd>
                <dd className="w-11 text-right tabular-nums text-slate-600">{Math.round((states[key] / total) * 100)}%</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </Panel>
  );
}

/** Ranked bars, lowest compliance first. */
export function BarList({ items, empty, limit = 6 }) {
  if (items.length === 0) return <EmptyState {...empty} />;
  return (
    <ul className="space-y-4">
      {items.slice(0, limit).map((item) => (
        <li key={item.key || item.label}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
            {item.to ? (
              <Link to={item.to} className="truncate font-medium text-slate-800 hover:text-blue-700 hover:underline">{item.label}</Link>
            ) : (
              <span className="truncate font-medium text-slate-800">{item.label}</span>
            )}
            <span className="flex-shrink-0 tabular-nums text-slate-600">
              {item.detail} <span className="ml-1 font-semibold text-slate-900">{formatPercent(item.percent)}</span>
            </span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-blue-50">
            <motion.div
              className="h-full rounded-full bg-blue-600"
              initial={{ width: 0 }}
              animate={{ width: `${item.percent || 0}%` }}
              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

const ACTIVITY = {
  completed: { verb: "completed", dot: "bg-emerald-600" },
  started: { verb: "is working on", dot: "bg-blue-600" },
  failed: { verb: "did not pass the quiz in", dot: "bg-amber-600" },
  assigned: { verb: "was assigned", dot: "bg-slate-400" },
};

export function ActivityPanel({ items, showOrganisation, className }) {
  return (
    <Panel title="Recent activity" className={className}>
      {items.length === 0 ? (
        <EmptyState title="Nothing has happened yet" text="Course starts, quiz results and completions will appear here." />
      ) : (
        <ul className="space-y-4">
          {items.map((a) => (
            <li key={a.id} className="flex gap-3">
              <span className={`mt-1.5 h-2.5 w-2.5 flex-shrink-0 rounded-full ${ACTIVITY[a.type].dot}`} />
              <div className="min-w-0 text-sm">
                <p className="text-slate-600">
                  <span className="font-semibold text-slate-900">{a.name}</span> {ACTIVITY[a.type].verb}{" "}
                  <span className="font-medium text-slate-800">{a.course}</span>
                  {a.score !== null && ` (${a.score}%)`}
                </p>
                <p className="mt-0.5 text-slate-600">{showOrganisation ? `${a.organization}, ` : ""}{timeAgo(a.at)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
