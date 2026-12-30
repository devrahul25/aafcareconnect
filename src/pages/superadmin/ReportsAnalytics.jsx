import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, CheckCircle2, Clock, GraduationCap } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import DataTable from "@/components/dashboard/DataTable";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { MonthlyBarsPanel, TrendPanel } from "@/components/dashboard/Charts";
import { BarList, CourseStatesPanel, Panel } from "@/components/dashboard/Panels";
import { StatCard, StatGrid } from "@/components/dashboard/StatCard";
import { HINTS, formatPercent } from "@/lib/training";
import { useDashboard } from "@/lib/useDashboard";

const COLUMNS = [
  { label: "Organisation", value: (o) => o.name, render: (o) => <Link to={`/superadmin/organisations/${o.id}?tab=reports`} className="font-semibold text-slate-900 hover:text-blue-700 hover:underline">{o.name}</Link> },
  { label: "Status", value: (o) => o.status.charAt(0) + o.status.slice(1).toLowerCase() },
  { label: "Active people", value: (o) => o.people, numeric: true },
  { label: "Courses assigned", value: (o) => o.assigned, numeric: true },
  { label: "Completed, in date", value: (o) => o.current, numeric: true },
  { label: "Compliance %", value: (o) => o.percent, render: (o) => formatPercent(o.percent), numeric: true },
  { label: "High risk", value: (o) => o.high_risk, numeric: true },
];

export default function ReportsAnalytics() {
  const [months, setMonths] = useState(6);
  const query = useDashboard("superadmin", { months }, { placeholderData: (previous) => previous });
  const d = query.data;
  if (!d) return <DashboardShell query={query} />;

  return (
    <DashboardShell query={query}>
      <PageHeader
        title="Reports & Analytics"
        subtitle="Training across every organisation, calculated from live records"
        actions={
          <select
            aria-label="Period for the charts"
            value={months}
            onChange={(e) => setMonths(Number(e.target.value))}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-base text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 sm:text-sm"
          >
            <option value={6}>Last 6 months</option>
            <option value={12}>Last 12 months</option>
          </select>
        }
      />
      <StatGrid>
        <StatCard label="Courses completed" value={d.completions.total} note={`${d.completions.this_month} this month`} icon={CheckCircle2} tone="green" hint="All completed courses, including those whose certificate has since expired." />
        <StatCard label="Average quiz score" value={d.average_score} suffix="%" icon={GraduationCap} hint={HINTS.score} />
        <StatCard label="CPD hours" value={d.cpd_hours} decimals={1} note="All time" icon={Clock} hint={HINTS.cpd} />
        <StatCard label="High risk" value={d.people.high_risk} note={`${d.people.compliant} fully compliant`} icon={AlertTriangle} tone={d.people.high_risk ? "red" : "slate"} hint={HINTS.highRisk} />
      </StatGrid>
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
        <TrendPanel data={d.trend} className="lg:col-span-2" />
        <CourseStatesPanel states={d.states} total={d.compliance.assigned} />
      </div>
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
        <MonthlyBarsPanel title="New people" subtitle={`Last ${months} months`} data={d.user_growth} dataKey="added" name="New accounts" empty={{ title: "No new accounts", text: "Accounts created in these months will show here." }} />
        <MonthlyBarsPanel title="New organisations" subtitle={`Last ${months} months`} data={d.organization_growth} dataKey="added" name="New organisations" empty={{ title: "No new organisations", text: "Organisations created in these months will show here." }} />
        <Panel title="Compliance by training area" subtitle="Lowest first" hint={HINTS.compliance}>
          <BarList items={d.categories.map((c) => ({ label: c.label, detail: `${c.current} of ${c.assigned}`, percent: c.percent }))} empty={{ title: "No courses assigned yet", text: "Each training area will show here once courses are assigned." }} />
        </Panel>
      </div>
      <DataTable columns={COLUMNS} rows={d.organizations.list} searchLabel="Search organisations" exportName="Organisations report" />
    </DashboardShell>
  );
}
