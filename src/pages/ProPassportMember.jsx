// @ts-nocheck
import { useState, useEffect, useMemo, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Send,
  Upload,
  Plus,
  Pencil,
  PauseCircle,
  Archive,
  History as HistoryIcon,
  Download,
  Share2,
  Link2,
  Check,
  ChevronDown,
  Loader2,
  Shield,
  MapPin,
  Mail,
  Phone,
  FileText,
  AlertCircle,
  HelpCircle,
} from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/api/apiClient";
import { toast } from "@/components/ui/use-toast";
import { errorText } from "@/lib/errorText";
import {
  loadMemberPassport,
  calculateMemberMetrics,
  assignTraining,
  markTrainingComplete,
  addCertificate,
  addCPDRecord,
  updateMember,
  updateMemberStatus,
  sendTrainingReminder,
  logAuditEvent,
  downloadPassportPdf,
  formatDate,
  daysUntil,
  getStatusFromExpiry,
  getAssignmentStatus,
  ACCOUNT_STATUS_MAP,
  COMPLIANCE_STATUS_MAP,
  REQUIREMENT_STATUS_MAP,
  SOURCE_LABELS,
  ROLE_OPTIONS,
} from "@/lib/proPassportService";

const TABS = [
  "Overview",
  "Training",
  "Certificates",
  "CPD History",
  "Compliance",
  "Professional Progression",
  "History",
];

const BUTTON_STYLE =
  "h-9 px-3 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors shadow-sm";
const INPUT_STYLE =
  "w-full h-9 px-3 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm";

function StatusBadge({ map, value }) {
  const [label, classes] = map[value] || [value || "—", "bg-slate-100 text-slate-600 border-slate-200"];
  return (
    <span className={`inline-flex items-center text-[11px] font-semibold rounded-full border px-2 py-0.5 whitespace-nowrap ${classes}`}>
      {label}
    </span>
  );
}

function FieldGroup({ label, children, error }) {
  return (
    <div>
      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">{label}</label>
      {children}
      {error && <p className="text-[11px] text-red-600 mt-1 font-semibold">{error}</p>}
    </div>
  );
}

function SummaryBox({ label, children }) {
  return (
    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">{label}</p>
      <div className="text-sm font-semibold text-slate-900">{children}</div>
    </div>
  );
}

function ModalWrapper({ title, subtitle, onClose, children, footer, wide }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className={`bg-white rounded-2xl shadow-2xl w-full ${wide ? "max-w-2xl" : "max-w-md"} max-h-[90vh] flex flex-col border border-slate-200`}>
        <div className="p-5 border-b border-slate-100 flex items-start justify-between gap-3">
          <div>
            <h2 className="font-heading font-bold text-slate-900 text-lg">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 hover:bg-slate-200 transition-colors"
          >
            ✕
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
        {footer && <div className="p-5 border-t border-slate-100 flex gap-3">{footer}</div>}
      </div>
    </div>
  );
}

export default function ProPassportMember() {
  const { memberId } = useParams();
  const { user, organisationId } = useAuth() || {};
  // The same request as the menu's, so it is already loaded
  const { data: organisation } = useQuery({
    queryKey: ["organization", user?.organization_id],
    queryFn: () => apiClient.get(`/organizations/${user.organization_id}`).then(res => res.data),
    enabled: !!user?.organization_id && user.role !== "super_admin",
    select: res => res.data,
  });

  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("Overview");
  const [activeModal, setActiveModal] = useState(null); // { type, payload }
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedVerify, setCopiedVerify] = useState(false);

  const actorName = user?.full_name || user?.email || "Manager";

  const loadData = useCallback(() => {
    if (!organisationId || !memberId) return;
    loadMemberPassport(organisationId, memberId)
      .then(setData)
      .catch(err => setError(err.message || "Failed to load member passport"));
  }, [organisationId, memberId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  /** Runs a change from a pop-up. The pop-up closes either way, with the reason when it failed. */
  const save = async change => {
    try {
      await change();
    } catch (err) {
      toast({ title: "Not saved", description: errorText(err, err?.response ? undefined : err?.message), variant: "destructive" });
    }
    setActiveModal(null);
    loadData();
  };

  const member = data?.member;
  const metrics = useMemo(() => {
    if (!member) return null;
    return calculateMemberMetrics(member, data);
  }, [member, data]);

  // Calculate learning streak
  const streakDays = useMemo(() => {
    if (!data?.history?.length) return 1;
    const historyDates = new Set(data.history.map(h => h.created_date?.slice(0, 10)).filter(Boolean));
    let count = 0;
    const d = new Date();
    while (historyDates.has(d.toISOString().slice(0, 10))) {
      count++;
      d.setDate(d.getDate() - 1);
    }
    return Math.max(1, count);
  }, [data?.history]);

  if (error) {
    return (
      <div className="p-6 max-w-lg mx-auto mt-10">
        <div className="card p-10 text-center text-sm text-slate-500 bg-white border border-slate-200">
          <p className="mb-4 text-base font-semibold text-slate-700">{error}</p>
          <Link to="/pro-passport" className="text-blue-600 font-bold hover:underline inline-flex items-center gap-1.5">
            <ArrowLeft size={14} /> Back to Pro Passport
          </Link>
        </div>
      </div>
    );
  }

  if (!data || !metrics) {
    return (
      <div className="flex items-center justify-center h-64 bg-white rounded-2xl border border-slate-100 m-6">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  const passportUrl = `${window.location.origin}/pro-passport/${member.id}`;

  const handleShare = async () => {
    await navigator.clipboard.writeText(passportUrl);
    await logAuditEvent(organisationId, {
      memberId: member.id,
      event: "Pro Passport shared",
      eventType: "passport_shared",
      actor: actorName,
      related: member.member_id,
    });
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
    loadData();
  };

  const handleVerificationLink = async () => {
    await navigator.clipboard.writeText(passportUrl);
    await logAuditEvent(organisationId, {
      memberId: member.id,
      event: "Verification link generated",
      eventType: "passport_shared",
      actor: actorName,
      related: member.member_id,
    });
    setCopiedVerify(true);
    setTimeout(() => setCopiedVerify(false), 2500);
    loadData();
  };

  const handleDownload = () => {
    const profile = {
      id: member.member_id,
      name: member.full_name,
      role: member.role_label,
      organisation: organisation?.name || "AAF CareConnect",
      level: metrics.level.name,
      email: member.email,
      cpdHours: metrics.cpdHours,
      complianceScore: metrics.score,
    };
    downloadPassportPdf(profile);
  };

  const isSuspended = member.account_status === "suspended";
  const isArchived = member.account_status === "archived";

  const initials = (member.full_name || "?")
    .split(" ")
    .map(w => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="p-4 md:p-6 space-y-5 animate-fade-in max-w-[1400px] mx-auto">
      {/* Back to all members link */}
      <div>
        <Link
          to="/pro-passport"
          className="text-xs font-semibold text-slate-500 hover:text-blue-600 inline-flex items-center gap-1.5 transition-colors"
        >
          <ArrowLeft size={13} /> Back to Pro Passport Members
        </Link>
      </div>

      {/* Passport Header Banner */}
      <div className="relative overflow-hidden rounded-2xl shadow-xl">
        <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950" />
        <div
          className="absolute inset-0 opacity-10"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 50%, #2563eb 0%, transparent 50%), radial-gradient(circle at 80% 20%, #7c3aed 0%, transparent 40%)",
          }}
        />

        <div className="relative z-10 p-6 md:p-8">
          <div className="flex flex-col lg:flex-row items-start lg:items-center gap-6">
            {/* Avatar */}
            <div className="relative flex-shrink-0">
              <div
                className={`w-24 h-24 rounded-2xl bg-gradient-to-br ${metrics.level.color} flex items-center justify-center text-white font-heading font-bold text-3xl shadow-xl border-2 border-white/20`}
              >
                {initials}
              </div>
              <div
                className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-emerald-500 border-2 border-slate-900 flex items-center justify-center shadow-md"
                title="Verified Regulatory Identity"
              >
                <Shield size={12} className="text-white" />
              </div>
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <p className="text-[10px] font-bold text-blue-400 uppercase tracking-widest">
                  AAF CareConnect™ Professional Passport
                </p>
              </div>
              <h1 className="font-heading font-bold text-3xl text-white mb-1 tracking-tight">
                {member.full_name}
              </h1>
              <p className="text-blue-200 font-semibold text-base mb-1">
                {member.role_label || "Member"}
              </p>
              <p className="text-slate-400 text-xs mb-3 font-medium">
                {organisation?.name || "AAF CareConnect"}
              </p>

              <div className="flex flex-wrap items-center gap-2.5 mb-3">
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-bold rounded-full border px-2.5 py-0.5 whitespace-nowrap ${metrics.level.bg} ${metrics.level.border} ${metrics.level.text}`}
                >
                  {metrics.level.icon} {metrics.level.name}
                </span>
                <span className="text-[10px] font-mono font-bold text-slate-300 bg-slate-800/90 border border-slate-700 rounded-full px-3 py-0.5">
                  {member.member_id}
                </span>
              </div>

              <div className="flex flex-wrap gap-4 text-xs text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Mail size={12} className="text-blue-400" /> {member.email}
                </span>
                <span className="flex items-center gap-1.5">
                  <Phone size={12} className="text-emerald-400" /> {member.phone || "—"}
                </span>
                <span className="flex items-center gap-1.5">
                  <MapPin size={12} className="text-amber-400" /> {member.team_location || "—"}
                </span>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-col gap-2 flex-shrink-0 w-full sm:w-auto">
              <button
                onClick={handleDownload}
                className="h-9 px-4 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-xl flex items-center justify-center gap-2 transition-colors shadow-md shadow-blue-900/30"
              >
                <Download size={13} /> Download PDF
              </button>
              <button
                onClick={handleShare}
                className="h-9 px-4 text-xs font-semibold bg-white/10 hover:bg-white/20 text-white rounded-xl flex items-center justify-center gap-2 transition-colors border border-white/10"
              >
                {copiedLink ? <Check size={13} className="text-emerald-400" /> : <Share2 size={13} />}
                {copiedLink ? "Link Copied!" : "Share Passport"}
              </button>
              <button
                onClick={handleVerificationLink}
                className="h-9 px-4 text-xs font-semibold bg-white/10 hover:bg-white/20 text-white rounded-xl flex items-center justify-center gap-2 transition-colors border border-white/10"
              >
                {copiedVerify ? <Check size={13} className="text-emerald-400" /> : <Link2 size={13} />}
                {copiedVerify ? "Link Copied!" : "Verification Link"}
              </button>
            </div>
          </div>

          {/* Level Progress */}
          <div className="mt-6 bg-white/5 rounded-xl p-4 border border-white/10 backdrop-blur-sm">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="text-lg">{metrics.level.icon}</span>
                <span className="text-sm font-bold text-white">{metrics.level.name}</span>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-400">{metrics.pointsToNext} points to </span>
                <span className="text-xs font-bold text-blue-400">
                  {metrics.next?.name || "Mastery Tier"}
                </span>
              </div>
            </div>
            <div className="h-2 bg-white/10 rounded-full overflow-hidden">
              <div
                className={`h-full bg-gradient-to-r ${metrics.level.color} rounded-full transition-all duration-1000`}
                style={{ width: `${metrics.levelProgress}%` }}
              />
            </div>
            <p className="text-[10px] text-slate-400 mt-1.5 font-medium">
              {metrics.levelProgress}% complete ({metrics.points} current points)
            </p>
          </div>
        </div>
      </div>

      {/* Quick Actions Bar */}
      <div className="flex flex-wrap gap-2 bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
        <button
          onClick={() => setActiveModal({ type: "assign" })}
          className={`${BUTTON_STYLE} bg-blue-600 text-white hover:bg-blue-500`}
        >
          <BookOpen size={13} /> Assign Training
        </button>
        <button
          onClick={() => setActiveModal({ type: "remind" })}
          className={`${BUTTON_STYLE} bg-white border border-slate-200 text-slate-700 hover:bg-slate-50`}
        >
          <Send size={13} /> Send Reminder
        </button>
        <button
          onClick={() => setActiveModal({ type: "cert" })}
          className={`${BUTTON_STYLE} bg-white border border-slate-200 text-slate-700 hover:bg-slate-50`}
        >
          <Upload size={13} /> Upload Existing Certificate
        </button>
        <button
          onClick={() => setActiveModal({ type: "cpd" })}
          className={`${BUTTON_STYLE} bg-white border border-slate-200 text-slate-700 hover:bg-slate-50`}
        >
          <Plus size={13} /> Add CPD Record
        </button>
        <button
          onClick={() => setActiveModal({ type: "edit" })}
          className={`${BUTTON_STYLE} bg-white border border-slate-200 text-slate-700 hover:bg-slate-50`}
        >
          <Pencil size={13} /> Edit Profile
        </button>

        <div className="flex gap-2 ml-auto">
          {isSuspended || isArchived ? (
            <button
              onClick={() => setActiveModal({ type: "status", payload: "active" })}
              className={`${BUTTON_STYLE} bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100`}
            >
              <CheckCircle2 size={13} /> Reactivate
            </button>
          ) : (
            <button
              onClick={() => setActiveModal({ type: "status", payload: "suspended" })}
              className={`${BUTTON_STYLE} bg-amber-50 border border-amber-200 text-amber-700 hover:bg-amber-100`}
            >
              <PauseCircle size={13} /> Suspend Member
            </button>
          )}
          {!isArchived && (
            <button
              onClick={() => setActiveModal({ type: "status", payload: "archived" })}
              className={`${BUTTON_STYLE} bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100`}
            >
              <Archive size={13} /> Archive Member
            </button>
          )}
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex gap-0 border-b border-slate-200 overflow-x-auto bg-white rounded-t-xl px-2">
        {TABS.map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-3 text-xs font-semibold border-b-2 transition-colors -mb-px whitespace-nowrap ${
              activeTab === tab
                ? "border-blue-600 text-blue-600 bg-blue-50/40 rounded-t-lg"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* ─── TAB 1: OVERVIEW ─── */}
      {activeTab === "Overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 animate-fade-in">
          {/* Member Summary */}
          <div className="lg:col-span-2 card p-5 bg-white border border-slate-200">
            <h3 className="font-heading font-bold text-slate-900 text-base mb-4">
              Member Summary
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <SummaryBox label="Member ID">
                <span className="font-mono text-xs">{member.member_id}</span>
              </SummaryBox>
              <SummaryBox label="Role">{member.role_label || "—"}</SummaryBox>
              <SummaryBox label="Start Date">{formatDate(member.start_date)}</SummaryBox>
              <SummaryBox label="Account Status">
                <StatusBadge map={ACCOUNT_STATUS_MAP} value={member.account_status} />
              </SummaryBox>
              <SummaryBox label="Compliance Status">
                <StatusBadge map={COMPLIANCE_STATUS_MAP} value={metrics.complianceStatus} />
              </SummaryBox>
              <SummaryBox label="Compliance Score">
                <span className="text-emerald-600 font-bold">{metrics.score}%</span>
              </SummaryBox>
              <SummaryBox label="CPD Hours">{metrics.cpdHours}h</SummaryBox>
              <SummaryBox label="Valid Certificates">{metrics.validCertCount}</SummaryBox>
              <SummaryBox label="Skills Score">
                {Math.min(100, Math.round(metrics.points / 2))}%
              </SummaryBox>
              <SummaryBox label="Learning Streak">
                {streakDays} day{streakDays === 1 ? "" : "s"}
              </SummaryBox>
              <SummaryBox label="Professional Level">
                <span className="text-xs font-bold text-slate-800">
                  {metrics.level.icon} {metrics.level.name}
                </span>
              </SummaryBox>
              <SummaryBox label="Progress to Next">
                {metrics.next ? `${metrics.levelProgress}% → ${metrics.next.name}` : "Top Level Tier"}
              </SummaryBox>
            </div>
          </div>

          {/* Mandatory Training Summary */}
          <div className="card p-5 bg-white border border-slate-200 flex flex-col justify-between">
            <div>
              <h3 className="font-heading font-bold text-slate-900 text-base mb-1">
                Mandatory Training Summary
              </h3>
              <p className="text-xs text-slate-500 mb-4">{metrics.total} mandatory requirements tracked</p>
              <div className="space-y-3">
                {[
                  ["Valid", metrics.valid, "bg-emerald-500", "text-emerald-600"],
                  ["Due Soon", metrics.dueSoon, "bg-amber-400", "text-amber-600"],
                  ["Expired", metrics.expired, "bg-red-500", "text-red-600"],
                  ["Missing", metrics.missing, "bg-slate-300", "text-slate-500"],
                ].map(([label, count, bg, text]) => (
                  <div key={label} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
                    <span className="flex items-center gap-2 text-sm text-slate-700 font-medium">
                      <span className={`w-2.5 h-2.5 rounded-full ${bg}`} />
                      {label}
                    </span>
                    <span className={`text-base font-bold ${text}`}>{count}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="pt-4 border-t border-slate-100 mt-4 text-xs text-slate-400">
              Auto-verified with regulatory Ofsted training requirements.
            </div>
          </div>
        </div>
      )}

      {/* ─── TAB 2: TRAINING ─── */}
      {activeTab === "Training" && (
        <div className="card overflow-x-auto bg-white border border-slate-200 shadow-sm animate-fade-in">
          {data.assignments?.length === 0 ? (
            <div className="p-12 text-center text-slate-400">
              <BookOpen size={32} className="mx-auto mb-2 opacity-40 text-blue-600" />
              <p className="text-sm font-semibold text-slate-700">No training assignments found.</p>
              <p className="text-xs text-slate-400 mt-1">Click &quot;Assign Training&quot; above to schedule training.</p>
            </div>
          ) : (
            <table className="w-full min-w-[900px]">
              <thead className="bg-slate-50 border-b border-slate-100">
                <tr>
                  {["Course Name", "Category", "Assigned", "Completed", "Expiry", "Result", "Status", "Actions"].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {data.assignments.map(a => {
                  const status = getAssignmentStatus(a);
                  return (
                    <tr key={a.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-4 py-3 text-sm font-semibold text-slate-900">
                        {a.course_title}
                        {a.mandatory && (
                          <span className="ml-1.5 text-[9px] font-bold text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded-full">
                            MANDATORY
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">{a.category || "—"}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{formatDate(a.assigned_date)}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{formatDate(a.completed_date)}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{formatDate(a.expiry_date)}</td>
                      <td className="px-4 py-3 text-xs text-slate-600 font-semibold">{a.result || "—"}</td>
                      <td className="px-4 py-3">
                        <StatusBadge map={REQUIREMENT_STATUS_MAP} value={status} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          {status !== "completed" && !a.from_course && (
                            <button
                              onClick={async () => {
                                await markTrainingComplete(organisationId, a, actorName);
                                loadData();
                              }}
                              className="h-7 px-2.5 text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg hover:bg-emerald-100"
                            >
                              Mark Complete
                            </button>
                          )}
                          <button
                            onClick={() => setActiveModal({ type: "assign", payload: a })}
                            className="h-7 px-2.5 text-[10px] font-semibold bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200"
                          >
                            Reassign
                          </button>
                          <button
                            onClick={() => setActiveModal({ type: "remind", payload: a.course_title })}
                            className="h-7 px-2.5 text-[10px] font-semibold bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100"
                          >
                            Remind
                          </button>
                          <button
                            onClick={() => setActiveModal({ type: "note", payload: a.course_title })}
                            className="h-7 px-2.5 text-[10px] font-semibold text-slate-500 hover:text-slate-800"
                          >
                            Note
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ─── TAB 3: CERTIFICATES ─── */}
      {activeTab === "Certificates" && (
        <div className="space-y-4 animate-fade-in">
          <div className="flex justify-end">
            <button
              onClick={() => setActiveModal({ type: "cert" })}
              className="h-9 px-4 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-500 flex items-center gap-2 shadow-sm"
            >
              <Plus size={14} /> Add Existing Certificate
            </button>
          </div>

          {data.certs?.length === 0 ? (
            <div className="card py-14 text-center text-slate-400 bg-white border border-slate-200">
              <Award size={32} className="mx-auto mb-2 opacity-40 text-blue-600" />
              <p className="text-sm font-semibold text-slate-700">No certificates recorded.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <CertificatesGroup title="Active Valid Certificates" certs={data.certs.filter(c => getStatusFromExpiry(c.expiry_date) === "valid")} />
              <CertificatesGroup title="Expiring Soon" certs={data.certs.filter(c => getStatusFromExpiry(c.expiry_date) === "due_soon")} />
              <CertificatesGroup title="Expired Certificates" certs={data.certs.filter(c => getStatusFromExpiry(c.expiry_date) === "expired")} />
              <CertificatesGroup title="External Qualifications" certs={data.certs.filter(c => c.source !== "aaf")} />
            </div>
          )}
        </div>
      )}

      {/* ─── TAB 4: CPD HISTORY ─── */}
      {activeTab === "CPD History" && (
        <div className="space-y-4 animate-fade-in">
          <div className="card p-4 flex items-center justify-between bg-white border border-slate-200">
            <p className="text-sm text-slate-600">
              <b className="text-slate-900 text-base">{metrics.cpdHours}h</b> total CPD hours recorded
            </p>
            <button
              onClick={() => setActiveModal({ type: "cpd" })}
              className="h-9 px-4 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-500 flex items-center gap-2 shadow-sm"
            >
              <Plus size={14} /> Add CPD Record
            </button>
          </div>

          <div className="card overflow-x-auto bg-white border border-slate-200">
            <table className="w-full min-w-[700px]">
              <thead className="bg-slate-50 border-b border-slate-100">
                <tr>
                  {["Activity / Course", "Date", "CPD Hours", "Source", "Evidence", "Status"].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {[
                  ...data.cpd.map(c => ({
                    id: c.id,
                    title: c.title,
                    date: c.activity_date,
                    hours: c.hours,
                    source: SOURCE_LABELS[c.source] || SOURCE_LABELS.organisation,
                    evidence: Boolean(c.evidence_uri),
                    status: c.status || "approved",
                  })),
                  ...data.certs.filter(c => c.cpd_hours).map(c => ({
                    id: c.id,
                    title: c.title,
                    date: c.issue_date,
                    hours: c.cpd_hours,
                    source: c.source === "aaf" ? "AAF CareConnect" : "External Certificate",
                    evidence: Boolean(c.file_uri),
                    status: "approved",
                  })),
                ].map((row, i) => (
                  <tr key={i} className="hover:bg-slate-50/50">
                    <td className="px-4 py-3 text-sm font-semibold text-slate-900">{row.title}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{formatDate(row.date)}</td>
                    <td className="px-4 py-3 text-xs font-bold text-indigo-600">{row.hours}h</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{row.source}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{row.evidence ? "Attached" : "—"}</td>
                    <td className="px-4 py-3 text-xs font-bold text-emerald-600 capitalize">{row.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─── TAB 5: COMPLIANCE ─── */}
      {activeTab === "Compliance" && (
        <ComplianceTab
          metrics={metrics}
          onReassign={assignment => setActiveModal({ type: "assign", payload: assignment })}
          onRemind={title => setActiveModal({ type: "remind", payload: title })}
        />
      )}

      {/* ─── TAB 6: PROFESSIONAL PROGRESSION ─── */}
      {activeTab === "Professional Progression" && (
        <ProgressionTab metrics={metrics} />
      )}

      {/* ─── TAB 7: HISTORY ─── */}
      {activeTab === "History" && (
        <div className="card p-6 bg-white border border-slate-200 animate-fade-in">
          <h3 className="font-heading font-bold text-slate-900 text-base mb-4">
            Audit Trail & Event Log
          </h3>
          <ol className="relative border-l-2 border-slate-200 ml-2 space-y-5">
            {data.history?.map(ev => (
              <li key={ev.id} className="ml-5">
                <span className="absolute -left-[7px] w-3 h-3 rounded-full bg-blue-600 border-2 border-white" />
                <p className="text-[11px] font-semibold text-slate-400">
                  {new Date(ev.created_date).toLocaleString("en-GB", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
                <p className="text-sm font-semibold text-slate-900 mt-0.5">{ev.event}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  By {ev.actor_name || "System"} · {ev.source || "Platform"}
                  {ev.related_item ? ` · ${ev.related_item}` : ""}
                </p>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* ─── MODALS DISPATCHER ─── */}
      {activeModal?.type === "assign" && (
        <AssignTrainingModal
          initial={activeModal.payload}
          onClose={() => setActiveModal(null)}
          onSubmit={req => save(async () => {
            await assignTraining(organisationId, member.id, [req], actorName);
          })}
        />
      )}

      {activeModal?.type === "cert" && (
        <AddCertificateModal
          onClose={() => setActiveModal(null)}
          onSubmit={cert => save(async () => {
            await addCertificate(organisationId, member.id, cert, actorName);
          })}
        />
      )}

      {activeModal?.type === "cpd" && (
        <AddCPDModal
          onClose={() => setActiveModal(null)}
          onSubmit={rec => save(async () => {
            await addCPDRecord(organisationId, member.id, rec, actorName);
          })}
        />
      )}

      {activeModal?.type === "edit" && (
        <EditProfileModal
          member={member}
          onClose={() => setActiveModal(null)}
          onSubmit={updates => save(async () => {
            await updateMember(organisationId, member, updates, actorName);
          })}
        />
      )}

      {activeModal?.type === "status" && (
        <StatusConfirmModal
          status={activeModal.payload}
          onClose={() => setActiveModal(null)}
          onConfirm={() => save(async () => {
            await updateMemberStatus(organisationId, member, activeModal.payload, actorName);
          })}
        />
      )}

      {activeModal?.type === "remind" && (
        <GenericInputModal
          title="Send Reminder"
          message={`Email ${member.email} a reminder notification regarding:`}
          defaultValue={activeModal.payload || ""}
          confirmLabel="Send Reminder"
          onClose={() => setActiveModal(null)}
          onConfirm={val => save(async () => {
            await sendTrainingReminder(organisationId, member, val, actorName);
          })}
        />
      )}

      {activeModal?.type === "note" && (
        <GenericInputModal
          title="Add Note"
          message={`Log note on: ${activeModal.payload}`}
          placeholder="Write confidential note…"
          confirmLabel="Save Note"
          onClose={() => setActiveModal(null)}
          onConfirm={val => save(async () => {
            await logAuditEvent(organisationId, {
              memberId: member.id,
              event: `Note on ${activeModal.payload}: ${val}`,
              eventType: "note",
              actor: actorName,
            });
          })}
        />
      )}
    </div>
  );
}

// ─── Sub-Components & Modals ──────────────────────────────────────────────────
function CertificatesGroup({ title, certs = [] }) {
  if (!certs.length) return null;
  return (
    <div className="card overflow-x-auto bg-white border border-slate-200 shadow-sm">
      <p className="px-4 pt-4 pb-2 text-sm font-bold text-slate-900">
        {title} <span className="text-slate-400 font-medium">({certs.length})</span>
      </p>
      <table className="w-full min-w-[900px]">
        <thead className="bg-slate-50 border-y border-slate-100">
          <tr>
            {["Certificate", "Provider", "Completed", "Expiry", "Category", "Level", "CPD", "Verification"].map(h => (
              <th key={h} className="text-left px-4 py-2.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50">
          {certs.map(c => (
            <tr key={c.id} className="hover:bg-slate-50/50">
              <td className="px-4 py-3">
                <p className="text-sm font-semibold text-slate-900">{c.title}</p>
                <span className={`text-[9px] font-bold uppercase ${c.source === "aaf" ? "text-blue-600" : "text-slate-500"}`}>
                  {c.source === "aaf" ? "AAF CareConnect Certificate" : "External Certificate"}
                </span>
              </td>
              <td className="px-4 py-3 text-xs text-slate-600">{c.provider || "—"}</td>
              <td className="px-4 py-3 text-xs text-slate-600">{formatDate(c.issue_date)}</td>
              <td className="px-4 py-3 text-xs text-slate-600">{formatDate(c.expiry_date)}</td>
              <td className="px-4 py-3 text-xs text-slate-600">{c.category || "—"}</td>
              <td className="px-4 py-3 text-xs text-slate-600">{c.level || "—"}</td>
              <td className="px-4 py-3 text-xs font-bold text-indigo-600">{c.cpd_hours}h</td>
              <td className="px-4 py-3">
                <StatusBadge map={REQUIREMENT_STATUS_MAP} value={c.verification_status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ComplianceTab({ metrics, onReassign, onRemind }) {
  const [expandedId, setExpandedId] = useState(null);
  const color =
    metrics.score >= 90 ? "text-emerald-600" : metrics.score >= 75 ? "text-amber-600" : "text-red-600";

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="card p-5 flex flex-wrap items-center gap-6 bg-white border border-slate-200">
        <div>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Overall Compliance Score
          </p>
          <p className={`font-heading font-bold text-4xl ${color}`}>{metrics.score}%</p>
          <p className="text-[11px] text-slate-400 mt-1">
            (Valid + Due Soon) ÷ {metrics.total} mandatory requirements
          </p>
        </div>
        <div className="flex gap-3 flex-wrap">
          {[
            ["Valid", metrics.valid, "text-emerald-600"],
            ["Due Soon", metrics.dueSoon, "text-amber-600"],
            ["Expired", metrics.expired, "text-red-600"],
            ["Missing", metrics.missing, "text-slate-500"],
          ].map(([label, count, textColor]) => (
            <div key={label} className="px-4 py-2 bg-slate-50 rounded-xl text-center min-w-[80px] border border-slate-100">
              <p className={`text-xl font-bold ${textColor}`}>{count}</p>
              <p className="text-[11px] text-slate-500">{label}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="card divide-y divide-slate-100 bg-white border border-slate-200">
        {!metrics.reqs?.length && (
          <p className="p-8 text-center text-sm text-slate-400">No mandatory requirements assigned.</p>
        )}
        {metrics.reqs?.map(req => {
          const isOpen = expandedId === req.id;
          const riskColor = req.risk === "high" ? "text-red-600" : req.risk === "medium" ? "text-amber-600" : "text-emerald-600";

          return (
            <div key={req.id}>
              <button
                onClick={() => setExpandedId(isOpen ? null : req.id)}
                className="w-full grid grid-cols-2 md:grid-cols-6 gap-2 items-center px-4 py-3 text-left hover:bg-slate-50 transition-colors"
              >
                <span className="text-sm font-semibold text-slate-900 md:col-span-2">
                  {req.requirement}
                </span>
                <span>
                  <StatusBadge map={REQUIREMENT_STATUS_MAP} value={req.status} />
                </span>
                <span className="text-xs text-slate-600">Expiry: {formatDate(req.expiry)}</span>
                <span className={`text-xs font-bold capitalize ${riskColor}`}>{req.risk} risk</span>
                <span className="text-xs text-slate-600 flex items-center justify-between">
                  {req.action}
                  <ChevronDown size={14} className={`transition-transform ${isOpen ? "rotate-180" : ""}`} />
                </span>
              </button>

              {isOpen && (
                <div className="px-4 pb-4 flex flex-wrap gap-2 bg-slate-50/70 border-t border-slate-100">
                  <p className="w-full text-xs text-slate-500 pt-2">
                    Evidence: {req.source} · Category: {req.category || "—"}
                  </p>
                  <button
                    className="h-8 px-3 text-xs font-semibold rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                    onClick={() => onReassign(req.assignment)}
                  >
                    Assign Training
                  </button>
                  <button
                    className="h-8 px-3 text-xs font-semibold rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                    onClick={() => onReassign(req.assignment)}
                  >
                    Assign Renewal
                  </button>
                  <button
                    className="h-8 px-3 text-xs font-semibold rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                    onClick={() => onRemind(req.requirement)}
                  >
                    Send Reminder
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ProgressionTab({ metrics }) {
  const criteria = [
    { label: "100% mandatory compliance", done: metrics.score === 100 },
    { label: "No expired certificates", done: metrics.expired === 0 },
    { label: "At least 20 CPD hours", done: metrics.cpdHours >= 20 },
    { label: "At least 5 valid certificates", done: metrics.validCertCount >= 5 },
    { label: `Reach ${metrics.next?.minPoints ?? metrics.points} points`, done: !metrics.next },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 animate-fade-in">
      <div className="card p-5 space-y-4 bg-white border border-slate-200">
        <div className="flex items-center justify-between">
          <h3 className="font-heading font-bold text-slate-900 text-base">Current Level</h3>
          <span className="text-[10px] text-slate-400 flex items-center gap-1 font-semibold">
            Calculated automatically
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-1 text-sm font-bold rounded-full border px-3 py-1 ${metrics.level.bg} ${metrics.level.border} ${metrics.level.text}`}
        >
          {metrics.level.icon} {metrics.level.name}
        </span>

        <div className="grid grid-cols-3 gap-3">
          <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
            <p className="text-[10px] text-slate-400 uppercase font-bold">Total Points</p>
            <p className="text-xl font-bold text-slate-900">{metrics.points}</p>
          </div>
          <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
            <p className="text-[10px] text-slate-400 uppercase font-bold">Next Level</p>
            <p className="text-sm font-bold text-slate-900 truncate">
              {metrics.next?.name || "Mastery Tier"}
            </p>
          </div>
          <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
            <p className="text-[10px] text-slate-400 uppercase font-bold">Points Needed</p>
            <p className="text-xl font-bold text-blue-600">{metrics.pointsToNext}</p>
          </div>
        </div>

        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
          <div
            className={`h-full bg-gradient-to-r ${metrics.level.color} rounded-full`}
            style={{ width: `${metrics.levelProgress}%` }}
          />
        </div>
        <p className="text-[11px] text-slate-400">
          Points = CPD hours + 5 per valid certificate + half of compliance score.
        </p>
      </div>

      <div className="card p-5 bg-white border border-slate-200">
        <h3 className="font-heading font-bold text-slate-900 text-base mb-3">Tier Advancement Criteria</h3>
        <div className="space-y-2">
          {criteria.map((c, i) => (
            <div
              key={i}
              className={`flex items-center gap-2.5 text-sm py-2 border-b border-slate-100 last:border-0 ${
                c.done ? "text-emerald-700 font-semibold" : "text-slate-500"
              }`}
            >
              {c.done ? (
                <CheckCircle2 size={16} className="text-emerald-600" />
              ) : (
                <AlertCircle size={16} className="text-slate-400" />
              )}
              <span>{c.label}</span>
              <span className="ml-auto text-[10px] font-bold uppercase tracking-wider">
                {c.done ? "Completed" : "Pending"}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Modal Dialogs ────────────────────────────────────────────────────────────
function AssignTrainingModal({ initial, onClose, onSubmit }) {
  const [form, setForm] = useState({
    title: initial?.course_title || "",
    category: initial?.category || "Safeguarding",
    mandatory: initial?.mandatory ?? true,
    renewalMonths: initial?.renewal_months || 24,
    dueDate: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    setSubmitting(true);
    await onSubmit({
      ...form,
      renewalMonths: Number(form.renewalMonths) || 24,
      dueDate: form.dueDate || undefined,
    });
  };

  return (
    <ModalWrapper
      title={initial ? "Assign Renewal / Reassign" : "Assign Training"}
      onClose={onClose}
      footer={
        <button
          disabled={!form.title || submitting}
          onClick={handleSubmit}
          className="flex-1 h-10 text-sm font-semibold bg-blue-600 text-white rounded-xl disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm hover:bg-blue-500"
        >
          {submitting && <Loader2 size={14} className="animate-spin" />} Assign
        </button>
      }
    >
      <div className="space-y-3">
        <FieldGroup label="Course Name *">
          <input
            className={INPUT_STYLE}
            value={form.title}
            onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
          />
        </FieldGroup>
        <FieldGroup label="Category">
          <input
            className={INPUT_STYLE}
            value={form.category}
            onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
          />
        </FieldGroup>
        <div className="grid grid-cols-2 gap-3">
          <FieldGroup label="Due Date">
            <input
              type="date"
              className={INPUT_STYLE}
              value={form.dueDate}
              onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))}
            />
          </FieldGroup>
          <FieldGroup label="Renews Every (months)">
            <input
              type="number"
              className={INPUT_STYLE}
              value={form.renewalMonths}
              onChange={e => setForm(f => ({ ...f, renewalMonths: e.target.value }))}
            />
          </FieldGroup>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700 font-medium pt-1">
          <input
            type="checkbox"
            checked={form.mandatory}
            onChange={e => setForm(f => ({ ...f, mandatory: e.target.checked }))}
            className="rounded text-blue-600 focus:ring-blue-500"
          />
          Mandatory requirement
        </label>
      </div>
    </ModalWrapper>
  );
}

function AddCertificateModal({ onClose, onSubmit }) {
  const [form, setForm] = useState({
    title: "",
    provider: "",
    issue_date: "",
    expiry_date: "",
    category: "Safeguarding",
    level: "Level 2",
    cpd_hours: "6",
    verification_status: "pending",
    source: "external",
  });
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState("");

  const handleSubmit = async () => {
    if (!form.title || !form.provider || !form.issue_date) {
      setErr("Certificate name, provider and completion date are required.");
      return;
    }
    setSubmitting(true);
    await onSubmit(form);
  };

  return (
    <ModalWrapper
      wide
      title="Add Existing Certificate"
      subtitle="Recorded as an External Certificate — not AAF-issued training"
      onClose={onClose}
      footer={
        <button
          disabled={submitting}
          onClick={handleSubmit}
          className="flex-1 h-10 text-sm font-semibold bg-blue-600 text-white rounded-xl disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm hover:bg-blue-500"
        >
          {submitting && <Loader2 size={14} className="animate-spin" />} Save Certificate
        </button>
      }
    >
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <FieldGroup label="Certificate Name *">
              <input
                className={INPUT_STYLE}
                value={form.title}
                onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              />
            </FieldGroup>
          </div>
          <FieldGroup label="Training Provider *">
            <input
              className={INPUT_STYLE}
              value={form.provider}
              onChange={e => setForm(f => ({ ...f, provider: e.target.value }))}
            />
          </FieldGroup>
          <FieldGroup label="Category">
            <input
              className={INPUT_STYLE}
              value={form.category}
              onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
            />
          </FieldGroup>
          <FieldGroup label="Completion Date *">
            <input
              type="date"
              className={INPUT_STYLE}
              value={form.issue_date}
              onChange={e => setForm(f => ({ ...f, issue_date: e.target.value }))}
            />
          </FieldGroup>
          <FieldGroup label="Expiry Date">
            <input
              type="date"
              className={INPUT_STYLE}
              value={form.expiry_date}
              onChange={e => setForm(f => ({ ...f, expiry_date: e.target.value }))}
            />
          </FieldGroup>
          <FieldGroup label="Level">
            <input
              className={INPUT_STYLE}
              value={form.level}
              onChange={e => setForm(f => ({ ...f, level: e.target.value }))}
            />
          </FieldGroup>
          <FieldGroup label="CPD Hours">
            <input
              type="number"
              className={INPUT_STYLE}
              value={form.cpd_hours}
              onChange={e => setForm(f => ({ ...f, cpd_hours: e.target.value }))}
            />
          </FieldGroup>
        </div>
        {err && <p className="text-xs text-red-600 font-semibold">{err}</p>}
      </div>
    </ModalWrapper>
  );
}

function AddCPDModal({ onClose, onSubmit }) {
  const [form, setForm] = useState({
    title: "",
    activity_date: new Date().toISOString().slice(0, 10),
    hours: "4",
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!form.title || !form.activity_date || Number(form.hours) <= 0) return;
    setSubmitting(true);
    await onSubmit(form);
  };

  return (
    <ModalWrapper
      title="Add CPD Record"
      subtitle="Shown as Organisation Added / External CPD"
      onClose={onClose}
      footer={
        <button
          disabled={!form.title || submitting}
          onClick={handleSubmit}
          className="flex-1 h-10 text-sm font-semibold bg-blue-600 text-white rounded-xl disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm hover:bg-blue-500"
        >
          {submitting && <Loader2 size={14} className="animate-spin" />} Save CPD Record
        </button>
      }
    >
      <div className="space-y-3">
        <FieldGroup label="Activity / Course Title *">
          <input
            className={INPUT_STYLE}
            value={form.title}
            onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
          />
        </FieldGroup>
        <div className="grid grid-cols-2 gap-3">
          <FieldGroup label="Date *">
            <input
              type="date"
              className={INPUT_STYLE}
              value={form.activity_date}
              onChange={e => setForm(f => ({ ...f, activity_date: e.target.value }))}
            />
          </FieldGroup>
          <FieldGroup label="CPD Hours *">
            <input
              type="number"
              step="0.5"
              className={INPUT_STYLE}
              value={form.hours}
              onChange={e => setForm(f => ({ ...f, hours: e.target.value }))}
            />
          </FieldGroup>
        </div>
      </div>
    </ModalWrapper>
  );
}

function EditProfileModal({ member, onClose, onSubmit }) {
  const [form, setForm] = useState({
    first_name: member.first_name || "",
    last_name: member.last_name || "",
    phone: member.phone || "",
    role_label: member.role_label || "",
    employee_id: member.employee_id || "",
    ssw_name: member.ssw_name || "",
    team_location: member.team_location || "",
    start_date: member.start_date || "",
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    setSubmitting(true);
    await onSubmit(form);
  };

  return (
    <ModalWrapper
      wide
      title="Edit Profile"
      subtitle={`Member ID ${member.member_id} and email cannot be changed`}
      onClose={onClose}
      footer={
        <button
          disabled={!form.first_name || !form.last_name || submitting}
          onClick={handleSubmit}
          className="flex-1 h-10 text-sm font-semibold bg-blue-600 text-white rounded-xl disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm hover:bg-blue-500"
        >
          {submitting && <Loader2 size={14} className="animate-spin" />} Save Changes
        </button>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <FieldGroup label="First Name *">
          <input
            className={INPUT_STYLE}
            value={form.first_name}
            onChange={e => setForm(f => ({ ...f, first_name: e.target.value }))}
          />
        </FieldGroup>
        <FieldGroup label="Last Name *">
          <input
            className={INPUT_STYLE}
            value={form.last_name}
            onChange={e => setForm(f => ({ ...f, last_name: e.target.value }))}
          />
        </FieldGroup>
        <FieldGroup label="Mobile Phone">
          <input
            className={INPUT_STYLE}
            value={form.phone}
            onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
          />
        </FieldGroup>
        <FieldGroup label="Role">
          <select
            className={INPUT_STYLE}
            value={form.role_label}
            onChange={e => setForm(f => ({ ...f, role_label: e.target.value }))}
          >
            {ROLE_OPTIONS.map(r => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </FieldGroup>
        <FieldGroup label="Employee ID">
          <input
            className={INPUT_STYLE}
            value={form.employee_id}
            onChange={e => setForm(f => ({ ...f, employee_id: e.target.value }))}
          />
        </FieldGroup>
        <FieldGroup label="Supervising Social Worker">
          <input
            className={INPUT_STYLE}
            value={form.ssw_name}
            onChange={e => setForm(f => ({ ...f, ssw_name: e.target.value }))}
          />
        </FieldGroup>
        <FieldGroup label="Team / Location">
          <input
            className={INPUT_STYLE}
            value={form.team_location}
            onChange={e => setForm(f => ({ ...f, team_location: e.target.value }))}
          />
        </FieldGroup>
        <FieldGroup label="Start Date">
          <input
            type="date"
            className={INPUT_STYLE}
            value={form.start_date}
            onChange={e => setForm(f => ({ ...f, start_date: e.target.value }))}
          />
        </FieldGroup>
      </div>
    </ModalWrapper>
  );
}

function StatusConfirmModal({ status, onClose, onConfirm }) {
  const [submitting, setSubmitting] = useState(false);
  const titles = {
    suspended: ["Suspend Member?", "The member will lose access until reactivated. Their history is kept.", "Suspend Member", true],
    archived: ["Archive Member?", "The member will be archived. Training, certificate, compliance and CPD history are retained permanently.", "Archive Member", true],
    active: ["Reactivate Member?", "The member's account will be set back to Active.", "Reactivate", false],
  };

  const [title, message, confirmLabel, isDanger] = titles[status] || ["Change Status?", "Confirm status change.", "Confirm", false];

  return (
    <ModalWrapper
      title={title}
      onClose={onClose}
      footer={
        <>
          <button
            onClick={onClose}
            className="flex-1 h-10 text-sm font-semibold border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            disabled={submitting}
            onClick={async () => {
              setSubmitting(true);
              await onConfirm();
            }}
            className={`flex-1 h-10 text-sm font-semibold text-white rounded-xl disabled:opacity-50 flex items-center justify-center gap-2 ${
              isDanger ? "bg-red-600 hover:bg-red-500" : "bg-blue-600 hover:bg-blue-500"
            }`}
          >
            {submitting && <Loader2 size={14} className="animate-spin" />} {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm text-slate-600 leading-relaxed">{message}</p>
    </ModalWrapper>
  );
}

function GenericInputModal({ title, message, defaultValue = "", placeholder = "", confirmLabel, onClose, onConfirm }) {
  const [text, setText] = useState(defaultValue);
  const [submitting, setSubmitting] = useState(false);

  return (
    <ModalWrapper
      title={title}
      onClose={onClose}
      footer={
        <>
          <button
            onClick={onClose}
            className="flex-1 h-10 text-sm font-semibold border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            disabled={submitting || !text.trim()}
            onClick={async () => {
              setSubmitting(true);
              await onConfirm(text);
            }}
            className="flex-1 h-10 text-sm font-semibold bg-blue-600 text-white rounded-xl disabled:opacity-50 flex items-center justify-center gap-2 hover:bg-blue-500"
          >
            {submitting && <Loader2 size={14} className="animate-spin" />} {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm text-slate-600 mb-3">{message}</p>
      <textarea
        className={`${INPUT_STYLE} h-24 py-2`}
        placeholder={placeholder}
        value={text}
        onChange={e => setText(e.target.value)}
      />
    </ModalWrapper>
  );
}

