import { Building2, CheckCircle2, CreditCard, Users } from "lucide-react";
import { DashboardHero, DashboardShell } from "@/components/dashboard/DashboardShell";
import { StatCard, StatGrid } from "@/components/dashboard/StatCard";
import { ActivityPanel, BarList, CourseStatesPanel, NextSteps, Panel } from "@/components/dashboard/Panels";
import { MonthlyBarsPanel, TrendPanel } from "@/components/dashboard/Charts";
import { HINTS, daysLeftText, plural } from "@/lib/training";
import { useDashboard } from "@/lib/useDashboard";

const workspace = (id, tab) => `/superadmin/organisations/${id}${tab ? `?tab=${tab}` : ""}`;

function nextSteps(d) {
  const steps = [];
  for (const r of d.subscriptions.renewals.slice(0, 2)) {
    steps.push({
      tone: r.days_left <= 0 ? "urgent" : "soon",
      title: r.days_left <= 0 ? `${r.name}'s subscription is past its renewal date` : `${r.name}'s subscription renews soon`,
      text: r.days_left <= 0 ? `It was due ${daysLeftText(r.days_left)}` : `It is due ${daysLeftText(r.days_left)}`,
      to: "/superadmin/subscriptions",
    });
  }
  if (d.accounts.pending) {
    steps.push({ tone: "soon", title: `${plural(d.accounts.pending, "account")} waiting for approval`, text: "Review and approve new sign-ups", to: "/superadmin/users" });
  }
  const risky = d.organizations.list.filter((o) => o.high_risk > 0).sort((a, b) => b.high_risk - a.high_risk)[0];
  if (risky) {
    steps.push({
      tone: "urgent",
      title: `${risky.name} has ${plural(risky.high_risk, "high-risk person", "high-risk people")}`,
      text: "Expired certificates or low course completion",
      to: workspace(risky.id, "reports"),
    });
  }
  const unused = d.organizations.list.find((o) => o.status !== "SUSPENDED" && o.assigned === 0);
  if (unused) {
    steps.push({ tone: "info", title: `${unused.name} has no courses assigned`, text: "Assign courses so their people can start learning", to: workspace(unused.id, "courses") });
  }
  return steps.sort((a, b) => ["urgent", "soon", "info"].indexOf(a.tone) - ["urgent", "soon", "info"].indexOf(b.tone));
}

export default function SuperAdminDashboard({ name }) {
  const query = useDashboard("superadmin");
  const d = query.data;
  if (!d) return <DashboardShell query={query} />;

  return (
    <DashboardShell query={query}>
      <DashboardHero
        name={name}
        context="Whole platform"
        summary={
          d.compliance.assigned
            ? `${plural(d.organizations.active, "active organisation")} and ${plural(d.people.total, "active person", "active people")}. ${d.compliance.current} of ${plural(d.compliance.assigned, "assigned course")} are completed and in date.`
            : `${plural(d.organizations.active, "active organisation")} and ${plural(d.people.total, "active person", "active people")}. No published courses are assigned yet.`
        }
        action={{ to: "/superadmin/organisations", label: "Manage organisations" }}
        secondary={{ to: "/superadmin/reports", label: "Open reports" }}
        ring={{ percent: d.compliance.percent, label: "Compliance", hint: HINTS.compliance }}
      />

      <StatGrid>
        <StatCard label="Active organisations" value={d.organizations.active} note={`${d.organizations.total} in total`} icon={Building2} tone="navy" to="/superadmin/organisations" hint="Organisations that can sign in now, including those on a trial. Suspended and deleted ones are not counted." />
        <StatCard label="Active people" value={d.people.total} note={`${plural(d.people.learners, "learner")}, ${d.people.staff} staff`} icon={Users} to="/superadmin/users" hint="People with an active account. Suspended accounts and people waiting for approval are not counted." />
        <StatCard label="Completed this month" value={d.completions.this_month} note={`${d.completions.last_month} last month`} icon={CheckCircle2} tone="green" to="/superadmin/reports" hint={HINTS.completions} />
        <StatCard label="Renewals due" value={d.subscriptions.renewals.length} note={`${plural(d.subscriptions.active, "active subscription")}`} icon={CreditCard} tone={d.subscriptions.renewals.length ? "amber" : "slate"} to="/superadmin/subscriptions" hint="Active subscriptions that renew in the next 60 days, or whose renewal date has passed." />
      </StatGrid>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
        <TrendPanel data={d.trend} className="lg:col-span-2" />
        <NextSteps steps={nextSteps(d)} allClear="No renewals, approvals or high-risk people need you right now." />
      </div>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
        <Panel title="Compliance by organisation" subtitle="Lowest first" hint={HINTS.compliance} link={{ to: "/superadmin/reports", label: "See all" }} className="lg:col-span-2">
          <BarList
            items={d.organizations.list
              .filter((o) => o.assigned > 0)
              .sort((a, b) => a.percent - b.percent)
              .map((o) => ({ key: o.id, label: o.name, detail: `${o.current} of ${o.assigned}`, percent: o.percent, to: workspace(o.id, "reports") }))}
            empty={{ title: "No courses assigned yet", text: "Assign published courses to an organisation to see how its people are doing.", action: { to: "/superadmin/course-library", label: "Open Course Library" } }}
          />
        </Panel>
        <CourseStatesPanel states={d.states} total={d.compliance.assigned} />
      </div>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
        <MonthlyBarsPanel
          title="New people"
          subtitle={`Accounts created in the last ${d.user_growth.length} months`}
          data={d.user_growth}
          dataKey="added"
          name="New accounts"
          empty={{ title: "No new accounts", text: "Accounts created in these months will show here." }}
          className="lg:col-span-2"
        />
        <ActivityPanel items={d.recent_activity.slice(0, 5)} showOrganisation />
      </div>
    </DashboardShell>
  );
}
