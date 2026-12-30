import { AlertTriangle, CheckCircle2, Clock, Users } from "lucide-react";
import { DashboardHero, DashboardShell } from "@/components/dashboard/DashboardShell";
import { StatCard, StatGrid } from "@/components/dashboard/StatCard";
import { ActivityPanel, BarList, CourseStatesPanel, NextSteps, Panel } from "@/components/dashboard/Panels";
import { MonthlyBarsPanel, TrendPanel } from "@/components/dashboard/Charts";
import { HINTS, plural } from "@/lib/training";
import { useAuth } from "@/lib/AuthContext";
import { useDashboard } from "@/lib/useDashboard";

/** Steps for people who look after others. `reports` is the page that lists the names behind each figure. */
export function peopleSteps(d, reports, { canAssign = false } = {}) {
  const steps = [];
  const link = (query) => reports && `${reports}?${query}`;
  if (d.certificates.expired) {
    steps.push({ tone: "urgent", title: `${plural(d.certificates.expired, "certificate has", "certificates have")} expired`, text: "See who needs to renew", to: link("tab=certificates&status=expired") });
  }
  if (d.states.failed) {
    steps.push({ tone: "soon", title: `${plural(d.states.failed, "quiz", "quizzes")} not passed yet`, text: "See who may need some help", to: link("tab=help") });
  }
  if (d.certificates.expiring) {
    steps.push({ tone: "soon", title: `${plural(d.certificates.expiring, "certificate")} running out within 90 days`, text: "Remind people before there is a gap", to: link("tab=certificates&status=expiring") });
  }
  if (d.states.not_started) {
    steps.push({ tone: "info", title: `${plural(d.states.not_started, "course")} not started`, text: "See which courses are waiting", to: link("tab=courses") });
  }
  if (canAssign && d.people.no_courses) {
    steps.push({ tone: "info", title: `${plural(d.people.no_courses, "person has", "people have")} no courses`, text: "Assign training so they can begin", to: "/orgadmin/courses" });
  }
  return steps;
}

/** The figures and charts shared by the organisation and team dashboards. */
export function PeopleDashboardBody({ d, reports, steps, categoriesEmpty }) {
  const link = (query) => reports && `${reports}?${query}`;
  return (
    <>
      <StatGrid>
        <StatCard label="Active people" value={d.people.total} note={`${plural(d.people.learners, "learner")}, ${d.people.staff} staff`} icon={Users} tone="navy" to={link("tab=people")} hint="People with an active account. Everyone here can be assigned training." />
        <StatCard label="Completed this month" value={d.completions.this_month} note={`${d.completions.last_month} last month`} icon={CheckCircle2} tone="green" to={link("tab=courses")} hint={HINTS.completions} />
        <StatCard label="Certificates expiring" value={d.certificates.expiring} note="In the next 90 days" icon={Clock} tone={d.certificates.expiring ? "amber" : "slate"} to={link("tab=certificates&status=expiring")} hint={HINTS.expiring} />
        <StatCard label="High risk" value={d.people.high_risk} note={`${d.people.compliant} fully compliant`} icon={AlertTriangle} tone={d.people.high_risk ? "red" : "slate"} to={link("tab=people&status=high_risk")} hint={HINTS.highRisk} />
      </StatGrid>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
        <TrendPanel data={d.trend} className="lg:col-span-2" />
        <NextSteps steps={steps} allClear="No expired certificates, failed quizzes or waiting courses." />
      </div>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
        <Panel title="Compliance by training area" subtitle="Lowest first" hint={HINTS.compliance} className="lg:col-span-2">
          <BarList
            items={d.categories.map((c) => ({ label: c.label, detail: `${c.current} of ${c.assigned}`, percent: c.percent }))}
            empty={categoriesEmpty}
          />
        </Panel>
        <CourseStatesPanel states={d.states} total={d.compliance.assigned} link={reports && { to: link("tab=courses"), label: "See courses" }} />
      </div>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
        <MonthlyBarsPanel
          title="Certificates running out"
          subtitle="Next 6 months"
          hint="How many certificates expire in each coming month, so you can plan renewals early."
          data={d.expiry_timeline}
          dataKey="expiring"
          name="Certificates"
          empty={{ title: "Nothing runs out soon", text: "No certificates expire in the next 6 months." }}
          className="lg:col-span-2"
        />
        <ActivityPanel items={d.recent_activity.slice(0, 5)} />
      </div>
    </>
  );
}

export default function OrganisationDashboard({ name }) {
  const { hasPermission } = useAuth();
  // Links only lead to pages this person's role can open
  const canAssign = hasPermission("courses", "read");
  const reports = hasPermission("reports", "read") ? "/orgadmin/reports" : null;
  const query = useDashboard("organization/current");
  const d = query.data;
  if (!d) return <DashboardShell query={query} />;

  return (
    <DashboardShell query={query}>
      <DashboardHero
        name={name}
        context={d.organization.name}
        summary={
          d.compliance.assigned
            ? `${d.compliance.current} of ${plural(d.compliance.assigned, "assigned course")} are completed and in date across ${plural(d.people.total, "person", "people")}.`
            : `You have ${plural(d.people.total, "active person", "active people")}. Assign your first course to start tracking compliance.`
        }
        action={d.compliance.assigned ? reports && { to: reports, label: "Open reports" } : canAssign && { to: "/orgadmin/courses", label: "Assign a course" }}
        secondary={hasPermission("learners", "read") && { to: "/orgadmin/learners", label: "View learners" }}
        ring={{ percent: d.compliance.percent, label: "Compliance", hint: HINTS.compliance }}
      />
      <PeopleDashboardBody
        d={d}
        reports={reports}
        steps={peopleSteps(d, reports, { canAssign })}
        categoriesEmpty={{ title: "No courses assigned yet", text: "Assign a course to see how each training area is doing.", ...(canAssign && { action: { to: "/orgadmin/courses", label: "Assign a course" } }) }}
      />
    </DashboardShell>
  );
}
