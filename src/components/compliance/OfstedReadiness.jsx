import { AlertTriangle, CheckCircle2, Download } from "lucide-react";
import { BarList, Panel } from "@/components/dashboard/Panels";
import { HINTS, formatPercent, plural, scoreText } from "@/lib/training";

/** Training evidence an inspector may ask for. It does not judge the wider inspection. */
export default function OfstedReadiness({ kpis, onReport, onOpen }) {
  const { agencyScore, areas, overdueCerts, expiring, highRisk, states } = kpis;
  const actions = [
    overdueCerts > 0 && { tab: "expiring", text: `Renew ${plural(overdueCerts, "expired certificate")}` },
    highRisk > 0 && { tab: "staff", text: `Support ${plural(highRisk, "high-risk person", "high-risk people")}` },
    states.failed > 0 && { tab: "staff", text: `Follow up ${plural(states.failed, "quiz", "quizzes")} not passed yet` },
    expiring > 0 && { tab: "expiring", text: `Plan renewals for ${plural(expiring, "certificate")} running out within 90 days` },
  ].filter(Boolean);

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="card flex flex-wrap items-center justify-between gap-5 p-6">
        <div className="max-w-xl">
          <h2 className="font-heading text-lg font-bold text-slate-900">Training evidence for inspection</h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">
            <span className={`font-bold ${scoreText(agencyScore)}`}>{formatPercent(agencyScore)}</span> of assigned courses are completed with an in-date
            certificate. This covers training only. An inspection also looks at care practice, records and leadership, which are not measured here.
          </p>
        </div>
        <button type="button" onClick={onReport} className="flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-700">
          <Download size={15} /> Download report
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Evidence by training area" subtitle="Lowest first" hint={HINTS.compliance}>
          <BarList
            limit={12}
            items={areas.map((a) => ({ label: a.label, detail: `${a.current} of ${a.assigned}`, percent: a.percent }))}
            empty={{ title: "No courses assigned yet", text: "Assign courses to build your training evidence." }}
          />
        </Panel>
        <Panel title="Before an inspection">
          {actions.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-slate-700"><CheckCircle2 size={16} className="text-emerald-600" /> Nothing needs attention in your training records.</p>
          ) : (
            <ul className="space-y-1">
              {actions.map((a) => (
                <li key={a.text}>
                  <button type="button" onClick={() => onOpen(a.tab)} className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-2 text-left text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50">
                    <AlertTriangle size={16} className="flex-shrink-0 text-amber-600" /> {a.text}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
