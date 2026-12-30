import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useReducedMotion } from "framer-motion";
import { EmptyState, Panel } from "./Panels";

// Checked for colour-blind readers and contrast on white
const BLUE = "#1b63b5";
const GREEN = "#059669";

const TICK = { fontSize: 12, fill: "#586e83" };
const AXIS = { axisLine: false, tickLine: false, tick: TICK };
const TOOLTIP = {
  contentStyle: { borderRadius: 12, border: "1px solid #d6e1e9", boxShadow: "0 12px 30px -10px rgb(15 23 42 / 0.25)", fontSize: 13 },
  itemStyle: { color: "#2e4459" },
  labelStyle: { color: "#10263f", fontWeight: 600 },
};

const Legend = ({ items }) => (
  <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
    {items.map(([label, color]) => (
      <span key={label} className="flex items-center gap-2">
        <span className="h-0.5 w-4 rounded-full" style={{ backgroundColor: color }} /> {label}
      </span>
    ))}
  </div>
);

export function TrendPanel({ data, className }) {
  const reduced = useReducedMotion();
  const empty = data.every((m) => m.assigned === 0 && m.completed === 0);
  return (
    <Panel
      title="Courses assigned and completed"
      subtitle={`Last ${data.length} months`}
      className={className}
      table={empty ? undefined : { columns: [{ key: "month", label: "Month" }, { key: "assigned", label: "Assigned" }, { key: "completed", label: "Completed" }], rows: data }}
    >
      {empty ? (
        <EmptyState title="No activity in this period" text="Courses assigned or completed in these months will show here." />
      ) : (
        <>
          <Legend items={[["Assigned", BLUE], ["Completed", GREEN]]} />
          <div className="relative min-h-[240px] flex-1">
            <div className="absolute inset-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 6, right: 8, left: -22, bottom: 0 }}>
                <defs>
                  {[["assigned", BLUE], ["completed", GREEN]].map(([key, color]) => (
                    <linearGradient key={key} id={`trend-${key}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={color} stopOpacity={0.2} />
                      <stop offset="100%" stopColor={color} stopOpacity={0} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid vertical={false} stroke="#e9f0f5" />
                <XAxis dataKey="month" {...AXIS} minTickGap={12} />
                <YAxis allowDecimals={false} {...AXIS} />
                <Tooltip {...TOOLTIP} cursor={{ stroke: "#b7c7d3" }} />
                <Area dataKey="assigned" name="Assigned" type="monotone" stroke={BLUE} strokeWidth={2} fill="url(#trend-assigned)" isAnimationActive={!reduced} activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} />
                <Area dataKey="completed" name="Completed" type="monotone" stroke={GREEN} strokeWidth={2} fill="url(#trend-completed)" isAnimationActive={!reduced} activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          </div>
        </>
      )}
    </Panel>
  );
}

/** One bar for each month. */
export function MonthlyBarsPanel({ title, subtitle, hint, data, dataKey, name, empty, className }) {
  const reduced = useReducedMotion();
  const isEmpty = data.every((m) => m[dataKey] === 0);
  return (
    <Panel
      title={title}
      subtitle={subtitle}
      hint={hint}
      className={className}
      table={isEmpty ? undefined : { columns: [{ key: "month", label: "Month" }, { key: dataKey, label: name }], rows: data }}
    >
      {isEmpty ? (
        <EmptyState {...empty} />
      ) : (
        <div className="relative min-h-[240px] flex-1">
            <div className="absolute inset-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 6, right: 8, left: -22, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#e9f0f5" />
              <XAxis dataKey="month" {...AXIS} minTickGap={8} />
              <YAxis allowDecimals={false} {...AXIS} />
              <Tooltip {...TOOLTIP} cursor={{ fill: "#e9f0f5" }} />
              <Bar dataKey={dataKey} name={name} fill={BLUE} radius={[6, 6, 0, 0]} maxBarSize={36} isAnimationActive={!reduced} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        </div>
      )}
    </Panel>
  );
}
