import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertTriangle, Award, BookOpen, CheckCircle2, Clock, GraduationCap, Target, Users } from "lucide-react";
import CertificateViewer from "@/components/cpd/CertificateViewer";
import PageHeader from "@/components/ui/PageHeader";
import DataTable, { Badge } from "./DataTable";
import { DashboardShell } from "./DashboardShell";
import { MonthlyBarsPanel, TrendPanel } from "./Charts";
import { BarList, CourseStatesPanel, Panel } from "./Panels";
import { StatCard, StatGrid } from "./StatCard";
import { CERTIFICATE_STATUSES, HINTS, PERSON_STATUSES, daysLeftText, formatDate, formatPercent, plural, timeAgo } from "@/lib/training";
import { useDashboard } from "@/lib/useDashboard";

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "people", label: "People" },
  { key: "courses", label: "Courses" },
  { key: "certificates", label: "Certificates" },
  { key: "help", label: "Quizzes to retake" },
];

const PEOPLE_COLUMNS = [
  { label: "Name", value: (p) => p.name, render: (p) => <span className="block"><span className="block font-semibold text-slate-900">{p.name}</span><span className="text-slate-500">{p.email}</span></span> },
  { label: "Email", value: (p) => p.email, exportOnly: true },
  { label: "Role", value: (p) => p.role },
  { label: "Status", value: (p) => PERSON_STATUSES[p.status].label, render: (p) => <Badge map={PERSON_STATUSES} value={p.status} /> },
  { label: "Compliance %", value: (p) => p.compliance, render: (p) => formatPercent(p.compliance), numeric: true },
  { label: "Completed", value: (p) => p.current, render: (p) => `${p.current} of ${p.assigned}`, numeric: true },
  { label: "Assigned", value: (p) => p.assigned, exportOnly: true },
  { label: "Average score %", value: (p) => p.average_score, render: (p) => formatPercent(p.average_score), numeric: true },
  { label: "CPD hours", value: (p) => p.cpd_hours, numeric: true },
  { label: "Expiring", value: (p) => p.expiring_certificates, numeric: true },
  { label: "Expired", value: (p) => p.expired_certificates, numeric: true },
  { label: "Last active", value: (p) => p.last_activity, exportValue: (p) => formatDate(p.last_activity), render: (p) => timeAgo(p.last_activity) },
];

const COURSE_COLUMNS = [
  { label: "Course", value: (c) => c.title, render: (c) => <span className="font-semibold text-slate-900">{c.title}</span> },
  { label: "Training area", value: (c) => c.category },
  { label: "Assigned", value: (c) => c.assigned, numeric: true },
  { label: "Completed", value: (c) => c.completed, numeric: true },
  { label: "In date %", value: (c) => c.percent, render: (c) => formatPercent(c.percent), numeric: true },
  { label: "Not passed yet", value: (c) => c.failed, numeric: true },
  { label: "Average score %", value: (c) => c.average_score, render: (c) => formatPercent(c.average_score), numeric: true },
  { label: "Average minutes", value: (c) => c.average_minutes, numeric: true },
];

const HELP_COLUMNS = [
  { label: "Name", value: (r) => r.name, render: (r) => <span className="font-semibold text-slate-900">{r.name}</span> },
  { label: "Course", value: (r) => r.course },
  { label: "Latest score %", value: (r) => r.score, render: (r) => formatPercent(r.score), numeric: true },
];

export function StatusFilter({ label, map, value, onChange }) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-base text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 sm:text-sm"
    >
      <option value="">All statuses</option>
      {Object.entries(map).map(([key, s]) => <option key={key} value={key}>{s.label}</option>)}
    </select>
  );
}

/** Every certificate, with a view and download button. */
export function CertificateTable({ certificates, exportName, status, onStatus }) {
  const [viewing, setViewing] = useState(null);
  const columns = [
    { label: "Certificate", value: (c) => c.title, render: (c) => <span className="font-semibold text-slate-900">{c.title}</span> },
    { label: "Name", value: (c) => c.name },
    { label: "Training area", value: (c) => c.category },
    { label: "Number", value: (c) => c.code },
    { label: "Issued", value: (c) => c.issued, render: (c) => formatDate(c.issued), exportValue: (c) => formatDate(c.issued) },
    {
      label: "Expires",
      value: (c) => c.expiry,
      exportValue: (c) => (c.expiry ? formatDate(c.expiry) : "Does not expire"),
      render: (c) => (c.expiry ? <span className="block whitespace-nowrap">{formatDate(c.expiry)}<span className="block text-slate-500">{daysLeftText(c.days_left)}</span></span> : "Does not expire"),
    },
    { label: "CPD hours", value: (c) => c.cpd_hours, numeric: true },
    { label: "Status", value: (c) => CERTIFICATE_STATUSES[c.status].label, render: (c) => <Badge map={CERTIFICATE_STATUSES} value={c.status} /> },
    {
      label: "Open",
      value: () => "",
      screenOnly: true,
      render: (c) => (
        <button type="button" onClick={() => setViewing(c)} className="h-10 rounded-xl px-3 text-sm font-semibold text-blue-700 hover:bg-blue-50">
          View
        </button>
      ),
    },
  ];

  return (
    <>
      <DataTable
        columns={columns}
        rows={status ? certificates.filter((c) => c.status === status) : certificates}
        searchLabel="Search certificates or names"
        exportName={exportName}
        filter={<StatusFilter label="Certificate status" map={CERTIFICATE_STATUSES} value={status} onChange={onStatus} />}
        empty={status ? "No certificates have this status." : "No certificates yet. They appear here when people complete a course."}
      />
      {viewing && (
        <CertificateViewer
          cert={{
            certId: viewing.code,
            title: viewing.title,
            person: viewing.name,
            provider: viewing.provider,
            issued: viewing.issued,
            expiry: viewing.expiry,
            status: viewing.status === "expiring" ? "expiring_soon" : viewing.status,
            hours: viewing.cpd_hours,
            level: viewing.level,
            category: viewing.category,
          }}
          onClose={() => setViewing(null)}
        />
      )}
    </>
  );
}

/**
 * Reports for an organisation or a team. The open tab and status are kept in the address,
 * so dashboard cards can open the exact list behind a number.
 * @param {{ source: string, title?: string, subtitle?: string, embedded?: boolean, only?: string }} props
 */
export default function TrainingReports({ source, title, subtitle, embedded = false, only }) {
  const [params, setParams] = useSearchParams();
  const [months, setMonths] = useState(6);
  const [localTab, setLocalTab] = useState(only || "overview");
  const [localStatus, setLocalStatus] = useState("");
  const query = useDashboard(source, { months }, { placeholderData: (previous) => previous });
  const d = query.data;
  if (!d) return <DashboardShell query={query} />;

  // Inside another tabbed page the address belongs to that page
  const requested = embedded ? localTab : params.get("tab");
  const tab = TABS.some((t) => t.key === requested) ? requested : "overview";
  const status = embedded ? localStatus : params.get("status") || "";
  const open = (nextTab, nextStatus = "") => {
    if (embedded) {
      setLocalTab(nextTab);
      setLocalStatus(nextStatus);
    } else {
      setParams({ tab: nextTab, ...(nextStatus ? { status: nextStatus } : {}) }, { replace: true });
    }
  };
  const fileName = d.organization?.name || "My team";

  return (
    <DashboardShell query={query}>
      {title && <PageHeader title={title} subtitle={subtitle} />}

      {!only && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Report" className="flex max-w-full gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                aria-pressed={tab === t.key}
                onClick={() => open(t.key)}
                className={`h-10 whitespace-nowrap rounded-lg px-4 text-sm font-semibold transition-colors ${tab === t.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
              >
                {t.label}
              </button>
            ))}
          </div>
          {tab === "overview" && (
            <select
              aria-label="Period for the trend chart"
              value={months}
              onChange={(e) => setMonths(Number(e.target.value))}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-base text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 sm:text-sm"
            >
              <option value={6}>Last 6 months</option>
              <option value={12}>Last 12 months</option>
            </select>
          )}
        </div>
      )}

      {tab === "overview" && (
        <>
          <StatGrid>
            <StatCard label="Compliance" value={d.compliance.percent} suffix="%" note={`${d.compliance.current} of ${plural(d.compliance.assigned, "course")}`} icon={Target} hint={HINTS.compliance} />
            <StatCard label="Courses completed" value={d.completions.total} note={`${d.completions.this_month} this month`} icon={CheckCircle2} tone="green" hint="All completed courses, including those whose certificate has since expired." />
            <StatCard label="Average quiz score" value={d.average_score} suffix="%" note="Completed courses" icon={GraduationCap} hint={HINTS.score} />
            <StatCard label="CPD hours" value={d.cpd_hours} decimals={1} note="All time" icon={Clock} hint={HINTS.cpd} />
            <StatCard label="Active people" value={d.people.total} note={`${plural(d.people.learners, "learner")}, ${d.people.staff} staff`} icon={Users} hint="People with an active account." />
            <StatCard label="High risk" value={d.people.high_risk} note={`${d.people.compliant} fully compliant`} icon={AlertTriangle} tone={d.people.high_risk ? "red" : "slate"} hint={HINTS.highRisk} />
            <StatCard label="Certificates expiring" value={d.certificates.expiring} note="In the next 90 days" icon={Award} tone={d.certificates.expiring ? "amber" : "slate"} hint={HINTS.expiring} />
            <StatCard label="Quizzes to retake" value={d.states.failed} note="Not passed yet" icon={BookOpen} tone={d.states.failed ? "amber" : "slate"} hint={HINTS.failed} />
          </StatGrid>
          <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
            <TrendPanel data={d.trend} className="lg:col-span-2" />
            <CourseStatesPanel states={d.states} total={d.compliance.assigned} />
          </div>
          <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
            <Panel title="Compliance by training area" subtitle="Lowest first" hint={HINTS.compliance}>
              <BarList
                limit={12}
                items={d.categories.map((c) => ({ label: c.label, detail: `${c.current} of ${c.assigned}`, percent: c.percent }))}
                empty={{ title: "No courses assigned yet", text: "Each training area will show here once courses are assigned." }}
              />
            </Panel>
            <MonthlyBarsPanel
              title="Certificates running out"
              subtitle="Next 6 months"
              hint="How many certificates expire in each coming month."
              data={d.expiry_timeline}
              dataKey="expiring"
              name="Certificates"
              empty={{ title: "Nothing runs out soon", text: "No certificates expire in the next 6 months." }}
            />
          </div>
        </>
      )}

      {tab === "people" && (
        <DataTable
          key="people"
          columns={PEOPLE_COLUMNS}
          rows={status ? d.people_list.filter((p) => p.status === status) : d.people_list}
          searchLabel="Search people"
          exportName={`${fileName} people`}
          filter={<StatusFilter label="Person status" map={PERSON_STATUSES} value={status} onChange={(s) => open("people", s)} />}
          empty={status ? "Nobody has this status." : "No active people yet."}
        />
      )}
      {tab === "courses" && (
        <DataTable key="courses" columns={COURSE_COLUMNS} rows={d.courses} searchLabel="Search courses" exportName={`${fileName} courses`} empty="No courses assigned yet." />
      )}
      {tab === "certificates" && (
        <CertificateTable certificates={d.certificate_list} exportName={`${fileName} certificates`} status={status} onStatus={(s) => open("certificates", s)} />
      )}
      {tab === "help" && (
        <DataTable key="help" columns={HELP_COLUMNS} rows={d.needs_help} searchLabel="Search names or courses" exportName={`${fileName} quizzes to retake`} empty="Nobody is waiting to retake a quiz." />
      )}
    </DashboardShell>
  );
}
