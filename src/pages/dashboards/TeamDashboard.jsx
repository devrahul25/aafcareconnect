import { UserPlus } from "lucide-react";
import { DashboardHero, DashboardShell } from "@/components/dashboard/DashboardShell";
import { StatGrid } from "@/components/dashboard/StatCard";
import { EmptyState, Panel } from "@/components/dashboard/Panels";
import { HINTS, plural } from "@/lib/training";
import { useDashboard } from "@/lib/useDashboard";
import { PeopleDashboardBody, peopleSteps } from "./OrganisationDashboard";

const REPORTS = "/team";

/** Managers and trainers: the learners assigned to them. */
export default function TeamDashboard({ name }) {
  const query = useDashboard("team");
  const d = query.data;
  if (!d) return <DashboardShell query={query} />;

  if (d.people.total === 0) {
    return (
      <DashboardShell query={query}>
        <DashboardHero name={name} context="Your team" summary="No learners are assigned to you yet, so there are no figures to show." />
        <StatGrid>
          <div className="col-span-2 lg:col-span-4">
            <Panel title="How to see your team here">
              <div className="flex flex-col items-center">
                <UserPlus size={28} className="mt-4 text-blue-600" />
                <EmptyState
                  title="Ask your organisation's administrator to assign learners to you"
                  text="They can do this in Staff: open your profile, then the Assigned Learners tab. Your figures appear as soon as they save."
                />
              </div>
            </Panel>
          </div>
        </StatGrid>
      </DashboardShell>
    );
  }

  return (
    <DashboardShell query={query}>
      <DashboardHero
        name={name}
        context="Your team"
        summary={
          d.compliance.assigned
            ? `Your ${plural(d.people.total, "learner")} ${d.people.total === 1 ? "has" : "have"} completed ${d.compliance.current} of ${plural(d.compliance.assigned, "assigned course")}, with certificates in date.`
            : `You support ${plural(d.people.total, "learner")}. No courses are assigned to them yet.`
        }
        action={{ to: `${REPORTS}?tab=people`, label: "View my learners" }}
        ring={{ percent: d.compliance.percent, label: "Compliance", hint: HINTS.compliance }}
      />
      <PeopleDashboardBody
        d={d}
        reports={REPORTS}
        steps={peopleSteps(d, REPORTS)}
        categoriesEmpty={{ title: "No courses assigned yet", text: "Once your learners are assigned courses, you will see how each training area is doing." }}
      />
    </DashboardShell>
  );
}
