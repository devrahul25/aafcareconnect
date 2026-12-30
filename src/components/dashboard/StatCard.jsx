import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import CountUp from "./CountUp";
import InfoHint from "./InfoHint";
import { rise, stagger } from "./motion";

// [card, icon, note]
const TONES = {
  navy: ["bg-slate-900 text-white", "bg-white/10 text-gold", "text-slate-300"],
  blue: ["bg-blue-100 text-slate-900", "bg-white text-blue-700", "text-slate-700"],
  green: ["bg-[#d8f0e4] text-slate-900", "bg-white text-emerald-700", "text-slate-700"],
  amber: ["bg-[#fdebc0] text-slate-900", "bg-white text-amber-800", "text-slate-700"],
  red: ["bg-[#fbdcd9] text-slate-900", "bg-white text-red-700", "text-slate-700"],
  slate: ["bg-white text-slate-900", "bg-slate-100 text-slate-700", "text-slate-600"],
};

/** One figure. With `to` the whole card opens the list behind the number. */
export function StatCard({ label, value, suffix, decimals, note, icon: Icon, tone = "blue", hint, to }) {
  const [card, icon, muted] = TONES[tone];
  return (
    <motion.div variants={rise} className={`group relative flex min-w-0 flex-col rounded-3xl p-4 transition-transform duration-200 sm:p-6 ${card} ${to ? "hover:-translate-y-1" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <span className={`flex h-10 w-10 items-center justify-center rounded-full ${icon}`}>
          <Icon size={18} />
        </span>
        <InfoHint label={label} onDark={tone === "navy"}>{hint}</InfoHint>
      </div>
      <p className="mt-5 font-display text-4xl leading-none sm:text-5xl">
        <CountUp value={value} suffix={suffix} decimals={decimals} />
      </p>
      <p className="mt-3 text-sm font-semibold sm:text-base">
        {to ? (
          <Link to={to} className="after:absolute after:inset-0 after:rounded-3xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-blue-500 focus-visible:after:ring-offset-2">
            {label}
          </Link>
        ) : (
          label
        )}
      </p>
      {note && <p className={`mt-0.5 pr-5 text-sm ${muted}`}>{note}</p>}
      {to && <ArrowUpRight size={18} aria-hidden="true" className={`absolute bottom-5 right-5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 max-sm:hidden ${muted}`} />}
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
