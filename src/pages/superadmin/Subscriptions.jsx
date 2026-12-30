import { CheckCircle2, Clock, CreditCard, Users } from "lucide-react";
import { Link } from "react-router-dom";
import PageHeader from "@/components/ui/PageHeader";
import DataTable, { Badge } from "@/components/dashboard/DataTable";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { StatCard, StatGrid } from "@/components/dashboard/StatCard";
import { formatDate } from "@/lib/training";
import { useDashboard } from "@/lib/useDashboard";

const GREEN = "bg-emerald-50 text-emerald-800 border-emerald-200";
const RED = "bg-red-50 text-red-800 border-red-200";
const STATUSES = {
  ACTIVE: { label: "Active", badge: GREEN },
  TRIAL: { label: "Trial", badge: "bg-blue-50 text-blue-800 border-blue-200" },
  PAST_DUE: { label: "Payment overdue", badge: RED },
  CANCELED: { label: "Cancelled", badge: RED },
};
const words = (text) => (text ? text.charAt(0) + text.slice(1).toLowerCase().replace(/_/g, " ") : "—");
const daysUntil = (date) => (date ? Math.ceil((new Date(date).getTime() - Date.now()) / 86400000) : null);

const used = (count, max) => (
  <span className={max && count > max ? "font-semibold text-red-700" : ""}>{count} of {max ?? "no limit"}</span>
);

const COLUMNS = [
  { label: "Organisation", value: (s) => s.organization_name, render: (s) => <Link to={`/superadmin/organisations/${s.organization_id}`} className="font-semibold text-slate-900 hover:text-blue-700 hover:underline">{s.organization_name}</Link> },
  { label: "Plan", value: (s) => words(s.plan) },
  { label: "Billing", value: (s) => words(s.billing_cycle) },
  { label: "Status", value: (s) => STATUSES[s.status]?.label || words(s.status), render: (s) => <Badge map={STATUSES} value={s.status} /> },
  { label: "Learners", value: (s) => s.learners, render: (s) => used(s.learners, s.max_learners), numeric: true },
  { label: "Learner limit", value: (s) => s.max_learners, exportOnly: true },
  { label: "Staff", value: (s) => s.staff, render: (s) => used(s.staff, s.max_staff), numeric: true },
  { label: "Staff limit", value: (s) => s.max_staff, exportOnly: true },
  { label: "Started", value: (s) => s.start_date, exportValue: (s) => formatDate(s.start_date), render: (s) => formatDate(s.start_date) },
  { label: "Renews", value: (s) => s.renewal_date, exportValue: (s) => formatDate(s.renewal_date), render: (s) => (s.renewal_date ? formatDate(s.renewal_date) : "No date set") },
];

export default function Subscriptions() {
  const query = useDashboard("subscriptions");
  if (!query.data) return <DashboardShell query={query} />;

  const active = query.data.filter((s) => s.status === "ACTIVE");
  const due = active.filter((s) => s.renewal_date && daysUntil(s.renewal_date) <= 60).length;
  const over = query.data.filter((s) => (s.max_learners && s.learners > s.max_learners) || (s.max_staff && s.staff > s.max_staff)).length;

  return (
    <DashboardShell query={query}>
      <PageHeader title="Subscriptions" subtitle="Each organisation's plan, places in use and renewal date" />
      <StatGrid>
        <StatCard label="Subscriptions" value={query.data.length} icon={CreditCard} hint="Every organisation with a plan, whatever its status." />
        <StatCard label="Active" value={active.length} icon={CheckCircle2} tone="green" hint="Subscriptions that are running now." />
        <StatCard label="Renewals due" value={due} note="In the next 60 days or overdue" icon={Clock} tone={due ? "amber" : "slate"} hint="Active subscriptions whose renewal date is within 60 days or has passed. Subscriptions without a date are not counted." />
        <StatCard label="Over their limit" value={over} note="More people than the plan allows" icon={Users} tone={over ? "red" : "slate"} hint="Organisations with more active learners or staff than their plan includes." />
      </StatGrid>
      <DataTable columns={COLUMNS} rows={query.data} searchLabel="Search organisations" exportName="Subscriptions" empty="No subscriptions yet. One is created with each new organisation." />
    </DashboardShell>
  );
}
