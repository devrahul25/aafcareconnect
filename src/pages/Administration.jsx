import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight, CheckCircle2, ShieldCheck, Target, UserPlus, Users } from "lucide-react";
import AuditLog from "@/components/admin/AuditLog";
import DataTable, { Badge } from "@/components/dashboard/DataTable";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Panel } from "@/components/dashboard/Panels";
import { StatCard, StatGrid } from "@/components/dashboard/StatCard";
import PageHeader from "@/components/ui/PageHeader";
import { HINTS, PERSON_STATUSES, formatPercent, timeAgo } from "@/lib/training";
import { useDashboard } from "@/lib/useDashboard";

const TABS = [
  { key: "people", label: "People" },
  { key: "audit", label: "Audit log" },
  { key: "organisation", label: "Organisation" },
];

const COLUMNS = [
  { label: "Name", value: (p) => p.name, render: (p) => <span className="block"><span className="block font-semibold text-slate-900">{p.name}</span><span className="text-slate-500">{p.email}</span></span> },
  { label: "Email", value: (p) => p.email, exportOnly: true },
  { label: "Role", value: (p) => p.role },
  { label: "Status", value: (p) => PERSON_STATUSES[p.status].label, render: (p) => <Badge map={PERSON_STATUSES} value={p.status} /> },
  { label: "Compliance %", value: (p) => p.compliance, render: (p) => formatPercent(p.compliance), numeric: true },
  { label: "CPD hours", value: (p) => p.cpd_hours, numeric: true },
  { label: "Certificates", value: (p) => p.certificates, numeric: true },
  { label: "Last active", value: (p) => p.last_activity, render: (p) => timeAgo(p.last_activity) },
  {
    label: "Manage",
    value: () => "",
    screenOnly: true,
    render: (p) => <Link to={p.is_staff ? `/orgadmin/staff/${p.id}` : "/orgadmin/learners"} className="inline-flex h-10 items-center text-sm font-semibold text-blue-700 hover:underline">Manage</Link>,
  },
];

const LINKS = [
  { to: "/orgadmin/staff", icon: UserPlus, title: "Invite staff", text: "Send an invitation and choose a role" },
  { to: "/orgadmin/learners/create", icon: Users, title: "Create a learner", text: "Add someone and assign their courses" },
  { to: "/orgadmin/roles", icon: ShieldCheck, title: "Roles and permissions", text: "Choose what each role can see and do" },
];

export default function Administration() {
  const [tab, setTab] = useState("people");
  const query = useDashboard("organization/current");
  const d = query.data;
  if (!d) return <DashboardShell query={query} />;
  const org = d.organization;

  return (
    <DashboardShell query={query}>
      <PageHeader title="Administration" subtitle="People, permissions and activity in your organisation" />
      <StatGrid>
        <StatCard label="Active people" value={d.people.total} note={`${d.people.staff} staff`} icon={Users} hint="People with an active account." />
        <StatCard label="Compliance" value={d.compliance.percent} suffix="%" icon={Target} hint={HINTS.compliance} />
        <StatCard label="Fully compliant" value={d.people.compliant} icon={CheckCircle2} tone="green" hint={HINTS.compliant} />
        <StatCard label="High risk" value={d.people.high_risk} icon={AlertTriangle} tone={d.people.high_risk ? "red" : "slate"} hint={HINTS.highRisk} to="/orgadmin/reports?tab=people&status=high_risk" />
      </StatGrid>

      <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        {LINKS.map(({ to, icon: Icon, title, text }) => (
          <Link key={to} to={to} className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition-[border-color,box-shadow] hover:border-slate-300 hover:shadow-md">
            <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><Icon size={18} /></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-slate-900">{title}</span><span className="block text-sm text-slate-500">{text}</span></span>
            <ArrowRight size={16} className="flex-shrink-0 text-slate-300 transition-[color,transform] group-hover:translate-x-0.5 group-hover:text-blue-600" />
          </Link>
        ))}
      </div>

      <div role="group" aria-label="Section" className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
        {TABS.map((t) => (
          <button key={t.key} type="button" aria-pressed={tab === t.key} onClick={() => setTab(t.key)} className={`h-10 whitespace-nowrap rounded-lg px-4 text-sm font-semibold transition-colors ${tab === t.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "people" && <DataTable columns={COLUMNS} rows={d.people_list} searchLabel="Search people" exportName={`${org.name} people`} empty="No active people yet. Invite staff or create a learner to begin." />}
      {tab === "audit" && <AuditLog />}
      {tab === "organisation" && (
        <Panel title={org.name} link={{ to: "/orgadmin/settings", label: "Edit details" }} className="max-w-2xl">
          <dl className="divide-y divide-slate-100 text-sm">
            {[
              ["Email", org.email],
              ["Phone", org.phone],
              ["Address", org.address],
              ["Ofsted number", org.ofsted_number],
              ["Plan", org.subscriptions?.[0]?.plan],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-6 py-3">
                <dt className="text-slate-500">{label}</dt>
                <dd className="text-right font-medium text-slate-900">{value || "Not added"}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      )}
    </DashboardShell>
  );
}
