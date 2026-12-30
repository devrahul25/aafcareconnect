import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, ChevronRight, Info, Table2, BarChart3 } from "lucide-react";
import InfoHint from "./InfoHint";
import { rise } from "./motion";
import { COURSE_STATES, formatPercent, plural, timeAgo } from "@/lib/training";

/** White box with a heading. With `table`, its figures can also be read as a table. */
export function Panel({ title, subtitle, hint, link, table, className = "", children }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <motion.section variants={rise} className={`flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-heading text-base font-bold text-slate-900">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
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
              className="flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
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
            <tr className="border-b border-slate-200 text-left text-slate-500">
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
      <p className="mt-1 max-w-xs text-sm text-slate-500">{text}</p>
      {action && (
        <Link to={action.to} className="mt-4 inline-flex h-10 items-center rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition-[background-color,transform] hover:bg-blue-700 active:scale-[0.97]">
          {action.label}
        </Link>
      )}
    </div>
  );
}

const STEP_TONES = {
  urgent: { icon: AlertTriangle, className: "bg-red-50 text-red-700" },
  soon: { icon: AlertTriangle, className: "bg-amber-50 text-amber-700" },
  info: { icon: Info, className: "bg-blue-50 text-blue-700" },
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
          <p className="mt-1 max-w-xs text-sm text-slate-500">{allClear}</p>
        </div>
      ) : (
        <ul className="-mx-2 space-y-1">
          {shown.map((step) => {
            const tone = STEP_TONES[step.tone];
            const Icon = tone.icon;
            return (
              <li key={step.title}>
                <Link to={step.to} className="group flex min-h-[56px] items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
                  <span className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl ${tone.className}`}><Icon size={16} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-slate-900">{step.title}</span>
                    <span className="block text-sm text-slate-500">{step.text}</span>
                  </span>
                  <ChevronRight size={16} className="flex-shrink-0 text-slate-300 transition-[color,transform] group-hover:translate-x-0.5 group-hover:text-blue-600" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

/** All assigned courses in one bar, split by where they stand. */
export function CourseStatesPanel({ states, total, link, className }) {
  const shown = Object.entries(COURSE_STATES).filter(([key]) => states[key] > 0);
  return (
    <Panel title="Where the courses stand" subtitle={plural(total, "assigned course")} link={total ? link : undefined} className={className}>
      {total === 0 ? (
        <EmptyState title="No courses assigned yet" text="Once courses are assigned, you will see here how many are done, in progress or overdue for renewal." />
      ) : (
        <>
          <div className="flex h-4 w-full gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
            {shown.map(([key, s]) => (
              <motion.div
                key={key}
                className="h-full origin-left"
                style={{ width: `${(states[key] / total) * 100}%`, backgroundColor: s.color }}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
              />
            ))}
          </div>
          <dl className="mt-5 space-y-3">
            {Object.entries(COURSE_STATES).map(([key, s]) => (
              <div key={key} className="flex items-center gap-3 text-sm">
                <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                <dt className="flex-1 text-slate-600">{s.label}</dt>
                <dd className="font-semibold tabular-nums text-slate-900">{states[key]}</dd>
                <dd className="w-11 text-right tabular-nums text-slate-500">{Math.round((states[key] / total) * 100)}%</dd>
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
            <span className="flex-shrink-0 tabular-nums text-slate-500">
              {item.detail} <span className="ml-1 font-semibold text-slate-900">{formatPercent(item.percent)}</span>
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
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
                <p className="mt-0.5 text-slate-500">{showOrganisation ? `${a.organization}, ` : ""}{timeAgo(a.at)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
