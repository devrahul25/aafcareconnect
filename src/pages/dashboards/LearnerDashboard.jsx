import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Award, BookOpen, CheckCircle2, Clock, PlayCircle } from "lucide-react";
import { DashboardHero, DashboardShell } from "@/components/dashboard/DashboardShell";
import { StatCard, StatGrid } from "@/components/dashboard/StatCard";
import { CourseStatesPanel, EmptyState, NextSteps, Panel } from "@/components/dashboard/Panels";
import { Badge } from "@/components/dashboard/DataTable";
import { CERTIFICATE_STATUSES, COURSE_STATES, daysLeftText, plural } from "@/lib/training";
import { useDashboard } from "@/lib/useDashboard";

const courseLink = (c) => `/learning-hub/course/${c.course_id}`;
// What to open first: renewals, then failed quizzes, then courses under way
const ORDER = ["expired", "failed", "in_progress", "not_started"];
const ACTION = { expired: "Renew", failed: "Try again", in_progress: "Continue", not_started: "Start" };

function nextSteps(todo, d) {
  const steps = todo.map((c) => {
    if (c.state === "expired") return { tone: "urgent", title: `Renew ${c.title}`, text: "Your certificate has expired", to: courseLink(c) };
    if (c.state === "failed") return { tone: "soon", title: `Try the ${c.title} quiz again`, text: c.failed_score === null ? "You can take it again" : `Your last score was ${c.failed_score}%`, to: courseLink(c) };
    if (c.state === "in_progress") return { tone: "info", title: `Finish ${c.title}`, text: `You are ${c.progress}% of the way through`, to: courseLink(c) };
    return { tone: "info", title: `Start ${c.title}`, text: c.minutes ? `About ${c.minutes} minutes` : "Ready when you are", to: courseLink(c) };
  });
  const expiring = d.certificate_list.filter((c) => c.status === "expiring");
  if (expiring.length) {
    steps.splice(todo.filter((c) => c.state === "expired").length, 0, {
      tone: "soon",
      title: `${expiring[0].title} certificate runs out ${daysLeftText(expiring[0].days_left)}`,
      text: "You can renew it here once it has expired",
      to: "/learner/certificates",
    });
  }
  return steps;
}

export default function LearnerDashboard({ name }) {
  const query = useDashboard("me");
  const d = query.data;
  if (!d) return <DashboardShell query={query} />;

  const todo = d.courses.filter((c) => c.state !== "current").sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state));
  const first = todo[0];
  const total = d.compliance.assigned;

  let summary = "No courses are assigned to you yet. Your organisation will add them, and they will appear here.";
  if (total && !first) summary = `Well done. You have completed all ${plural(total, "course")} assigned to you.`;
  else if (total) summary = `You have completed ${d.compliance.current} of ${plural(total, "course")}. Next up: ${first.title}.`;

  return (
    <DashboardShell query={query}>
      <DashboardHero
        name={name}
        summary={summary}
        action={first ? { to: courseLink(first), label: `${ACTION[first.state]} ${first.state === "failed" ? "the quiz" : "course"}` } : { to: "/learner/certificates", label: "View my certificates" }}
        secondary={total ? { to: "/learner/learning", label: "All my courses" } : undefined}
        ring={{ percent: d.compliance.percent, label: "Completed", hint: "Courses you have completed with an in-date certificate, out of all the courses assigned to you." }}
      />

      <StatGrid>
        <StatCard label="Courses to do" value={todo.length} note={`${plural(total, "course")} assigned`} icon={BookOpen} tone="navy" to="/learner/learning" hint="Courses you have not finished yet, including any that need renewing." />
        <StatCard label="Completed" value={d.states.current} note="With an in-date certificate" icon={CheckCircle2} tone="green" to="/learner/learning" hint="Courses you have finished. If a certificate expires, the course moves back to your to-do list." />
        <StatCard label="CPD hours" value={d.cpd_hours} decimals={1} note="All time" icon={Clock} to="/learner/cpd" hint="CPD means continuing professional development. These are the learning hours you have earned from your certificates and completed courses." />
        <StatCard label="Certificates" value={d.certificates.total} note={d.certificates.expiring ? `${d.certificates.expiring} running out soon` : `${d.certificates.expired} expired`} icon={Award} tone={d.certificates.expired ? "red" : d.certificates.expiring ? "amber" : "slate"} to="/learner/certificates" hint="Every certificate you have earned. Open one to view or download it." />
      </StatGrid>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
        <Panel title="Carry on learning" link={total ? { to: "/learner/learning", label: "See all" } : undefined} className="lg:col-span-2">
          {todo.length === 0 ? (
            <EmptyState title={total ? "You are up to date" : "Nothing to do yet"} text={total ? "New courses will appear here when they are assigned to you." : "When your organisation assigns a course, you can start it from here."} />
          ) : (
            <ul className="divide-y divide-slate-100">
              {todo.slice(0, 4).map((c) => (
                <li key={c.id}>
                  <Link to={courseLink(c)} className="group -mx-2 flex items-center gap-4 rounded-xl px-2 py-3 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
                    <span className="flex h-14 w-20 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100 text-slate-400">
                      {c.thumbnail_url ? <img src={c.thumbnail_url} alt="" className="h-full w-full object-cover" /> : <PlayCircle size={22} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-900">{c.title}</span>
                      <span className="mt-1 flex items-center gap-2 text-sm text-slate-500"><Badge map={COURSE_STATES} value={c.state} /></span>
                      {c.state === "in_progress" && (
                        <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-slate-100">
                          <motion.span className="block h-full rounded-full bg-blue-600" initial={{ width: 0 }} animate={{ width: `${c.progress}%` }} transition={{ duration: 0.8, delay: 0.2 }} />
                        </span>
                      )}
                    </span>
                    <span className="hidden items-center gap-1 text-sm font-semibold text-blue-700 sm:flex">
                      {ACTION[c.state]} <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <NextSteps steps={nextSteps(todo, d)} allClear={total ? "You have finished everything assigned to you." : "There is nothing for you to do yet."} />
      </div>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
        <Panel title="My certificates" link={d.certificates.total ? { to: "/learner/certificates", label: "See all" } : undefined} className="lg:col-span-2">
          {d.certificate_list.length === 0 ? (
            <EmptyState title="No certificates yet" text="Finish a course to earn your first certificate. It will be saved here for you to download." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {d.certificate_list.slice(0, 5).map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-3">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-slate-900">{c.title}</span>
                    <span className="text-sm text-slate-500">
                      {c.days_left === null ? "Does not expire" : `${c.status === "expired" ? "Expired" : "Expires"} ${daysLeftText(c.days_left)}`}
                    </span>
                  </span>
                  <Badge map={CERTIFICATE_STATUSES} value={c.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <CourseStatesPanel states={d.states} total={total} />
      </div>
    </DashboardShell>
  );
}
