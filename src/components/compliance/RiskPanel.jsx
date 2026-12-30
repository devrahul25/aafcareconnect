import { useState } from "react";
import { AlertTriangle, Flame, Info, Send, RefreshCw, Loader2 } from "lucide-react";
import { complianceApi } from "@/api/complianceApi";
import { toast } from "@/components/ui/use-toast";

const RISK_CFG = {
  critical: { bg: "bg-red-600",    light: "bg-red-50",    border: "border-red-200",    text: "text-red-700",    icon: Flame,         label: "Critical" },
  high:     { bg: "bg-red-500",    light: "bg-red-50",    border: "border-red-200",    text: "text-red-600",    icon: AlertTriangle, label: "High Risk" },
  medium:   { bg: "bg-amber-500",  light: "bg-amber-50",  border: "border-amber-200",  text: "text-amber-700",  icon: AlertTriangle, label: "Medium Risk" },
  low:      { bg: "bg-blue-500",   light: "bg-blue-50",   border: "border-blue-200",   text: "text-blue-700",   icon: Info,          label: "Low Risk"  },
};

const LEVELS = ["critical", "high", "medium", "low"];
const LEVEL_LABELS = { critical: "Expired", high: "14 days", medium: "45 days", low: "90 days" };

const errorText = (err) => {
  const message = err?.response?.data?.error;
  return (typeof message === "string" ? message : message?.message) || "Please check your connection and try again.";
};

export default function RiskPanel({ riskItems, onRefresh }) {
  const [loadingItem, setLoadingItem] = useState(null);
  const groups = LEVELS;
  const itemsList = riskItems || [];
  const areas = [...new Set(itemsList.map(r => r.area))].sort();

  const handleAction = async (r, idx) => {
    if (r.days <= 0 && r.certificateId && !window.confirm(`Mark this certificate for ${r.person} as renewed for one year? Only do this once you have seen the new certificate.`)) return;
    setLoadingItem(idx);
    try {
      if (r.days <= 0 && r.certificateId) {
        await complianceApi.renewCertificate({ certificateId: r.certificateId, renewalDays: 365 });
        toast({ title: "Renewed", description: `Certificate renewed for ${r.person}.` });
      } else {
        await complianceApi.sendReminder({ userId: r.userId, message: `Your certificate needs attention: ${r.issue}. Please sign in to renew your training.` });
        toast({ title: "Reminder Sent", description: `Email sent to ${r.person}.` });
      }
      if (onRefresh) onRefresh();
    } catch (err) {
      toast({ title: "That did not work", description: errorText(err), variant: "destructive" });
    } finally {
      setLoadingItem(null);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Risk items */}
        <div className="space-y-3">
          {itemsList.length === 0 && <p className="card p-8 text-center text-sm text-slate-600">No certificates have expired or run out within 90 days.</p>}
          {groups.map(level => {
            const items = itemsList.filter(r => r.level === level);
            if (!items.length) return null;
            const cfg = RISK_CFG[level];
            const Icon = cfg.icon;
            return (
              <div key={level}>
                <div className={`flex items-center gap-2 px-3 py-1.5 rounded-t-xl ${cfg.bg}`}>
                  <Icon size={13} className="text-white" />
                  <span className="text-xs font-bold text-white uppercase tracking-wider">{cfg.label}</span>
                  <span className="ml-auto text-xs font-bold bg-white/20 text-white rounded-full px-1.5">{items.length}</span>
                </div>
                <div className={`border-x border-b ${cfg.border} rounded-b-xl overflow-hidden`}>
                  {items.map((r, i) => (
                    <div key={i} className={`flex items-start gap-3 px-4 py-3 ${i > 0 ? `border-t ${cfg.border}` : ""} ${cfg.light} hover:brightness-95 transition-all`}>
                      <div className="flex-1 min-w-0">
                        <p className={`text-xs font-bold ${cfg.text}`}>{r.person} — {r.area}</p>
                        <p className="text-[11px] text-slate-600 mt-0.5">{r.issue}</p>
                      </div>
                      <button
                        onClick={() => handleAction(r, `${level}-${i}`)}
                        disabled={loadingItem === `${level}-${i}`}
                        className={`h-6 px-2 text-[9px] font-semibold text-white rounded-md flex items-center gap-1 flex-shrink-0 transition-colors ${cfg.bg} hover:opacity-80 disabled:opacity-50`}
                      >
                        {loadingItem === `${level}-${i}` ? (
                          <Loader2 size={9} className="animate-spin" />
                        ) : r.days <= 0 && r.certificateId ? (
                          <><RefreshCw size={9} /> Renew</>
                        ) : (
                          <><Send size={9} /> Remind</>
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Real counts by training area */}
        <div className="card p-5 self-start">
          <h3 className="text-sm font-bold text-slate-900 mb-1">Risks by training area</h3>
          <p className="text-sm text-slate-500 mb-4">Certificates that have expired or run out within 14, 45 or 90 days</p>
          {areas.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">Nothing to show.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 text-left font-medium">Training area</th>
                    {LEVELS.map(l => <th key={l} className="whitespace-nowrap px-2 py-2 text-right font-medium">{LEVEL_LABELS[l]}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {areas.map(area => (
                    <tr key={area} className="border-b border-slate-100 last:border-0">
                      <td className="py-2.5 font-medium text-slate-900">{area}</td>
                      {LEVELS.map(l => {
                        const count = itemsList.filter(r => r.area === area && r.level === l).length;
                        return <td key={l} className={`px-2 py-2.5 text-right tabular-nums ${count ? "font-semibold text-slate-900" : "text-slate-400"}`}>{count}</td>;
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
