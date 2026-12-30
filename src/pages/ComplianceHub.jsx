import { useState, useEffect, useCallback } from "react";
import { useOutletContext } from "react-router-dom";
import {
  Shield, Users, Award, AlertTriangle, Clock,
  TrendingUp, Bell, Flame, BarChart3, Sparkles, CheckCircle2,
  RefreshCw, Loader2
} from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import KpiCard from "@/components/ui/KpiCard";
import ComplianceScoreGauge from "@/components/compliance/ComplianceScoreGauge";
import DeptCompliance from "@/components/compliance/DeptCompliance";
import StaffMatrix from "@/components/compliance/StaffMatrix";
import StaffProfile from "@/components/compliance/StaffProfile";
import ExpiringCertsCentre from "@/components/compliance/ExpiringCertsCentre";
import MandatoryTracker from "@/components/compliance/MandatoryTracker";
import OfstedReadiness from "@/components/compliance/OfstedReadiness";
import RiskPanel from "@/components/compliance/RiskPanel";
import AlertCentre from "@/components/compliance/AlertCentre";
import ComplianceAIAssistant from "@/components/compliance/ComplianceAIAssistant";
import ExecutiveDashboard from "@/components/compliance/ExecutiveDashboard";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/api/apiClient";
import { complianceApi } from "@/api/complianceApi";
import { useAuth } from "@/lib/AuthContext";
import { toast } from "@/components/ui/use-toast";
import InfoHint from "@/components/dashboard/InfoHint";
import { HINTS, formatPercent, scoreText } from "@/lib/training";

const RISK_DOTS = { critical: "bg-red-600", high: "bg-red-500", medium: "bg-amber-500", low: "bg-blue-500" };

const TABS = [
  { key: "dashboard",  label: "Dashboard",         icon: BarChart3    },
  { key: "staff",      label: "Staff Matrix",       icon: Users        },
  { key: "expiring",   label: "Expiring Certs",     icon: Clock        },
  { key: "mandatory",  label: "Mandatory Training", icon: CheckCircle2 },
  { key: "ofsted",     label: "Inspection Evidence",   icon: Shield       },
  { key: "risk",       label: "Risks",  icon: Flame        },
  { key: "alerts",     label: "Alert Centre",       icon: Bell         },
  { key: "ai",         label: "AI Assistant",       icon: Sparkles     },
  { key: "executive",  label: "Executive View",     icon: TrendingUp   },
];

export default function ComplianceHub() {
  const context = useOutletContext() || {};
  const { user: authUser, organisationId: authOrgId, organisation: authOrg } = useAuth();

  const activeOrgId = context.organisationId || authOrgId || authUser?.organization_id;
  const { data: orgData } = useQuery({
    queryKey: ['organization', activeOrgId],
    queryFn: () => apiClient.get(`/organizations/${activeOrgId}`).then(res => res.data),
    enabled: !!activeOrgId,
  });
  const orgName = context.organisation?.name || authOrg?.name || orgData?.data?.name || "your organisation";

  const [tab, setTab] = useState("dashboard");
  const [selectedStaff, setSelectedStaff] = useState(null);
  const [kpis, setKpis] = useState(null);
  const [staffRows, setStaffRows] = useState([]);
  const [expiringCerts, setExpiringCerts] = useState({ expiring: [], expired: [] });
  const [mandatoryTraining, setMandatoryTraining] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const loadRealTimeData = useCallback(async (isSilent = false) => {
    try {
      if (!isSilent) setRefreshing(true);

      const [summaryRes, staffRes, certsRes, trainingRes, alertsRes] = await Promise.allSettled([
        complianceApi.getSummary({ organization_id: activeOrgId }),
        complianceApi.getStaffMatrix({ organization_id: activeOrgId }),
        complianceApi.getExpiringCerts({ organization_id: activeOrgId }),
        complianceApi.getMandatoryTraining({ organization_id: activeOrgId }),
        complianceApi.getAlerts({ organization_id: activeOrgId })
      ]);

      let loadedKpis = null;
      let loadedStaff = [];
      let loadedCerts = { expiring: [], expired: [] };
      let loadedTraining = [];
      let loadedAlerts = [];

      // Never guess a compliance score: without the real one, say so
      if (summaryRes.status !== "fulfilled" || !summaryRes.value) {
        throw summaryRes.reason || new Error("No compliance summary");
      }
      loadedKpis = summaryRes.value;
      if (staffRes.status === "fulfilled" && Array.isArray(staffRes.value)) {
        loadedStaff = staffRes.value;
      }
      if (certsRes.status === "fulfilled" && certsRes.value) {
        loadedCerts = certsRes.value;
      }
      if (trainingRes.status === "fulfilled" && Array.isArray(trainingRes.value)) {
        loadedTraining = trainingRes.value;
      }
      if (alertsRes.status === "fulfilled" && Array.isArray(alertsRes.value)) {
        loadedAlerts = alertsRes.value;
      }

      setKpis(loadedKpis);
      setLoadError(false);
      setStaffRows(loadedStaff);
      setExpiringCerts(loadedCerts);
      setMandatoryTraining(loadedTraining);
      setAlerts(loadedAlerts);
    } catch (err) {
      console.error("Failed to load real-time compliance data:", err);
      setLoadError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeOrgId]);

  useEffect(() => {
    loadRealTimeData();
  }, [loadRealTimeData]);

  // Handle PDF report generation
  const handleGenerateReport = async () => {
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ unit: "mm", format: "a4" });
      const currentScore = kpis.agencyScore;
      const staffTotal = staffRows.length;
      const compliantTotal = kpis.fullyCompliant;
      const highRiskTotal = kpis.highRisk;

      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, 210, 50, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(18);
      doc.text("AAF CareConnect™ Compliance Report", 105, 22, { align: "center" });
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(148, 163, 184);
      doc.text(`Generated ${new Date().toLocaleDateString("en-GB")}  ·  ${orgName}`, 105, 35, { align: "center" });

      doc.setFillColor(248, 250, 252);
      doc.roundedRect(15, 60, 85, 45, 3, 3, "F");
      doc.setTextColor(15, 23, 42);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(28);
      doc.text(formatPercent(currentScore).replace("—", "No data"), 57, 82, { align: "center" });
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(100, 116, 139);
      doc.text("Compliance: assigned courses in date", 57, 92, { align: "center" });

      doc.setFillColor(248, 250, 252);
      doc.roundedRect(110, 60, 85, 45, 3, 3, "F");
      doc.setTextColor(15, 23, 42);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(28);
      doc.text(`${compliantTotal}/${staffTotal}`, 152, 82, { align: "center" });
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(100, 116, 139);
      doc.text(`People fully compliant (${highRiskTotal} high risk)`, 152, 92, { align: "center" });

      doc.save("Compliance_Intelligence_Report.pdf");
      toast({ title: "Report Downloaded", description: "Executive compliance report successfully generated." });
    } catch (e) {
      toast({ title: "Error", description: "Failed to create PDF report", variant: "destructive" });
    }
  };

  if (loading && !kpis) {
    return (
      <div className="flex flex-col items-center justify-center h-80 space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <p className="text-sm font-semibold text-slate-600">Loading compliance figures…</p>
        <p className="text-xs text-slate-400">Checking courses and certificates</p>
      </div>
    );
  }

  if (loadError && !kpis) {
    return (
      <div className="flex flex-col items-center justify-center h-80 text-center p-6">
        <AlertTriangle className="w-8 h-8 text-amber-500 mb-3" />
        <h1 className="text-lg font-bold text-slate-900 mb-1">Compliance data could not be loaded</h1>
        <p className="text-sm text-slate-500 mb-5">Please try again. If it keeps happening, sign out and back in.</p>
        <button
          onClick={() => loadRealTimeData(false)}
          disabled={refreshing}
          className="h-10 px-5 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-500 disabled:opacity-50"
        >
          Try again
        </button>
      </div>
    );
  }

  const { agencyScore, fullyCompliant, expiring, overdueCerts, renewalsDue, highRisk, unreadAlerts } = kpis || {};
  const displayStaff = staffRows || [];
  const liveRisks = kpis?.liveRisks || [];

  return (
    <div className="p-6 space-y-5 animate-fade-in max-w-[1440px] mx-auto">
      <PageHeader
        title="Compliance Hub"
        subtitle="Who is up to date, what is running out and what to do about it"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {unreadAlerts > 0 && (
              <button
                onClick={() => setTab("alerts")}
                className="relative h-9 px-4 text-sm font-semibold bg-red-50 border border-red-200 text-red-700 rounded-lg hover:bg-red-100 flex items-center gap-2 transition-colors"
              >
                <Bell size={14} />
                <span>{unreadAlerts} Alert{unreadAlerts > 1 ? "s" : ""}</span>
                <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-red-500 rounded-full border border-white" />
              </button>
            )}
            <button
              onClick={() => loadRealTimeData(false)}
              disabled={refreshing}
              className="h-9 px-4 text-sm font-semibold bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 flex items-center gap-2 transition-colors disabled:opacity-50"
            >
              <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} /> Refresh
            </button>
            <button
              onClick={handleGenerateReport}
              className="h-9 px-4 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-500 flex items-center gap-2 transition-colors shadow-xs"
            >
              <TrendingUp size={14} /> Generate Report
            </button>
          </div>
        }
      />

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <KpiCard title="Compliance Score"      value={formatPercent(agencyScore)} icon={Shield}        iconBg="bg-emerald-600" />
        <KpiCard title="Fully Compliant Staff" value={fullyCompliant}    icon={Users}         iconBg="bg-blue-600"    />
        <KpiCard title="Certs Expiring"        value={expiring}          icon={Clock}         iconBg="bg-amber-500"   />
        <KpiCard title="Expired / Overdue"     value={overdueCerts}      icon={AlertTriangle} iconBg="bg-red-600"     />
        <KpiCard title="Renewals Due"          value={renewalsDue}       icon={Award}         iconBg="bg-indigo-600"  />
        <KpiCard title="High Risk Staff"       value={highRisk}          icon={Flame}         iconBg="bg-rose-600"    />
      </div>

      <p className="flex items-center gap-1 text-sm text-slate-600">
        <span>How is compliance worked out?</span>
        <InfoHint label="Compliance">{HINTS.compliance}</InfoHint>
      </p>

      {/* High Risk Alert Banner */}
      {highRisk > 0 && (
        <div className="card border-l-4 border-l-red-600 bg-red-50/70 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertTriangle size={18} className="text-red-600 flex-shrink-0" />
            <div>
              <p className="text-sm font-bold text-slate-900">
                {highRisk} {highRisk > 1 ? "people are" : "person is"} high risk
              </p>
              <p className="text-sm text-slate-600 mt-0.5">They have an expired certificate, or fewer than 75% of their courses are completed and in date.</p>
            </div>
          </div>
          <button
            onClick={() => setTab("staff")}
            className="h-8 px-3.5 text-xs font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700 flex-shrink-0 transition-colors shadow-xs"
          >
            View Staff Matrix
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-0 border-b border-slate-200 overflow-x-auto overflow-y-hidden">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors -mb-px whitespace-nowrap ${
              tab === key ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            <Icon size={13} />
            {label}
            {key === "alerts" && unreadAlerts > 0 && (
              <span className="w-4 h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                {unreadAlerts}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab: Dashboard */}
      {tab === "dashboard" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 animate-fade-in">
          <div className="lg:col-span-1 space-y-5">
            <ComplianceScoreGauge score={agencyScore} />
            <DeptCompliance depts={kpis?.deptCompliance} />
          </div>
          <div className="lg:col-span-2 space-y-5">
            {/* Live Risk Telemetry */}
            <div className="card p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Flame size={15} className="text-red-500" /> Certificates at risk
                </h3>
                <span className="text-xs text-slate-500 font-medium">Most urgent first</span>
              </div>
              <div className="space-y-2">
                {liveRisks.length === 0 && <p className="py-4 text-sm text-slate-500">No certificates have expired or run out within 90 days.</p>}
                {liveRisks.slice(0, 6).map((r) => (
                  <div key={r.label} className="flex items-center gap-3 p-2.5 rounded-lg bg-slate-50">
                    <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${RISK_DOTS[r.level]}`} />
                    <p className="text-sm text-slate-700">{r.label}</p>
                  </div>
                ))}
              </div>
              <button
                onClick={() => setTab("risk")}
                className="mt-3.5 text-xs font-semibold text-blue-600 hover:text-blue-700 transition-colors inline-flex items-center gap-1"
              >
                See all risks
              </button>
            </div>

            {/* Staff Compliance Snapshot */}
            <div className="card p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-slate-900">Staff Compliance Snapshot</h3>
                <span className="text-xs text-slate-400">{displayStaff.length} active staff accounts</span>
              </div>
              {displayStaff.length === 0 ? (
                <p className="text-sm text-slate-400 py-6 text-center">No staff records found in this organisation.</p>
              ) : (
                <div className="space-y-2.5">
                  {displayStaff.slice(0, 6).map(s => (
                    <div
                      key={s.id}
                      onClick={() => setSelectedStaff(s)}
                      className="flex items-center gap-3 cursor-pointer hover:bg-slate-50 rounded-xl p-2 transition-colors group"
                    >
                      <div className={`w-8 h-8 rounded-full ${s.avatarColor || "bg-blue-600"} flex items-center justify-center text-white text-xs font-bold flex-shrink-0`}>
                        {s.avatar || "ST"}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-800 group-hover:text-blue-700 transition-colors">{s.name}</span>
                          <span className={`text-xs font-bold ${scoreText(s.score)}`}>
                            {formatPercent(s.score)}
                          </span>
                        </div>
                        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1">
                          <div
                            className={`h-full rounded-full ${s.score >= 90 ? "bg-emerald-500" : s.score >= 75 ? "bg-amber-400" : "bg-red-500"}`}
                            style={{ width: `${s.score || 0}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <button
                onClick={() => setTab("staff")}
                className="mt-3.5 text-xs font-semibold text-blue-600 hover:text-blue-700 transition-colors inline-flex items-center gap-1"
              >
                See everyone
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tabs Views */}
      {tab === "staff"     && <StaffMatrix staffList={displayStaff} onSelect={setSelectedStaff} />}
      {tab === "expiring"  && <ExpiringCertsCentre certsData={expiringCerts} onRefresh={loadRealTimeData} />}
      {tab === "mandatory" && <MandatoryTracker trainingData={mandatoryTraining} onRefresh={loadRealTimeData} />}
      {tab === "ofsted"    && <OfstedReadiness kpis={kpis} onReport={handleGenerateReport} onOpen={setTab} />}
      {tab === "risk"      && <RiskPanel riskItems={liveRisks} onRefresh={loadRealTimeData} />}
      {tab === "alerts"    && <AlertCentre alertsList={alerts} />}
      {tab === "ai"        && <ComplianceAIAssistant />}
      {tab === "executive" && <ExecutiveDashboard kpis={kpis} staffList={displayStaff} orgName={orgName} />}

      {/* Staff Profile Slide-over Drawer */}
      {selectedStaff && (
        <StaffProfile
          staff={selectedStaff}
          onClose={() => setSelectedStaff(null)}
          onRefresh={loadRealTimeData}
        />
      )}
    </div>
  );
}