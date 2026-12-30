import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import CountUp from "./CountUp";
import InfoHint from "./InfoHint";
import { rise, stagger } from "./motion";

const TONES = {
  blue: "bg-blue-50 text-blue-700",
  green: "bg-emerald-50 text-emerald-700",
  amber: "bg-amber-50 text-amber-700",
  red: "bg-red-50 text-red-700",
  slate: "bg-slate-100 text-slate-700",
};

/** One figure. With `to` the whole card opens the list behind the number. */
export function StatCard({ label, value, suffix, decimals, note, icon: Icon, tone = "blue", hint, to }) {
  return (
    <motion.div
      variants={rise}
      className={`group relative flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 transition-[box-shadow,transform,border-color] duration-200 ${
        to ? "hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-lg hover:shadow-slate-900/5" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${TONES[tone]}`}>
          <Icon size={17} />
        </span>
        <InfoHint label={label}>{hint}</InfoHint>
      </div>
      <p className="mt-4 font-heading text-3xl font-bold leading-none tracking-tight text-slate-900 tabular-nums">
        <CountUp value={value} suffix={suffix} decimals={decimals} />
      </p>
      <p className="mt-2 text-sm font-semibold text-slate-700">
        {to ? (
          <Link to={to} className="rounded-2xl after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-blue-500">
            {label}
          </Link>
        ) : (
          label
        )}
      </p>
      {note && <p className="mt-0.5 text-xs text-slate-500">{note}</p>}
      {to && (
        <ArrowUpRight size={16} aria-hidden="true" className="absolute bottom-4 right-4 text-slate-300 transition-[color,transform] duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-blue-600" />
      )}
    </motion.div>
  );
}

export function StatGrid({ children }) {
  return (
    <motion.div data-tour="dashboard-summary" variants={stagger} className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {children}
    </motion.div>
  );
}
