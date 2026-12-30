import { X, Mail, Shield, Award, BookOpen, TrendingUp, Send, ExternalLink, RefreshCw, CheckCircle2, AlertTriangle, Clock, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { fmt, daysUntil } from "@/lib/platformStore";
import { formatPercent, scoreText } from "@/lib/training";
import AuditLog from "@/components/admin/AuditLog";
import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/api/apiClient";
import { toast } from "@/components/ui/use-toast";
import { ConfirmDialog } from "@/components/ui/Modal";
import { useAuth } from "@/lib/AuthContext";

const RISK_CFG = {
  low:    { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200", label: "Low Risk"    },
  medium: { bg: "bg-amber-50",  text: "text-amber-700",   border: "border-amber-200",   label: "Medium Risk" },
  high:   { bg: "bg-red-50",    text: "text-red-700",     border: "border-red-200",     label: "High Risk"   },
};

const ROLE_BADGE = {
  administrator: "badge-violet", manager: "badge-blue", learner: "badge-slate",
  trainer: "badge-green", responsible_individual: "badge-red",
};
const ROLE_LABELS = {
  administrator: "Administrator", manager: "Manager", learner: "Learner",
  trainer: "Trainer", responsible_individual: "Resp. Individual",
};

export default function UserDrawerEnhanced({ user, orgId, onClose }) {
  const [innerTab, setInnerTab] = useState("overview");

  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canSeeAudit = hasPermission("admin", "manage");
  const [isAssigning, setIsAssigning] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [assignError, setAssignError] = useState("");
  const [removing, setRemoving] = useState(null);

  const { data: certs = [], isSuccess: certsLoaded } = useQuery({
    queryKey: ['cpd-certificates', user?.id, orgId || 'current'],
    queryFn: () => {
      const params = { user_id: user.id };
      if (orgId) params.organization_id = orgId;
      return apiClient.get('/cpd-certificates', { params }).then(res => (res.data.data || []).map(c => {
        const days = c.expiry_date ? daysUntil(c.expiry_date) : null;
        return { ...c, expiry: c.expiry_date, status: days === null ? 'valid' : days <= 0 ? 'expired' : days <= 90 ? 'expiring_soon' : 'valid' };
      }));
    },
    enabled: !!user?.id
  });

  const { data: enrolments = [], refetch: refetchEnrolments } = useQuery({
    queryKey: ['course-enrolments', user?.id, orgId || 'current'],
    queryFn: () => {
      const params = { userId: user.id };
      if (orgId) params.organization_id = orgId;
      return apiClient.get('/course-enrolments', { params }).then(res => res.data.data || []);
    },
    enabled: !!user?.id,
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });

  const { data: allCourses = [] } = useQuery({
    queryKey: ['courses', orgId || 'current'],
    queryFn: () => {
      const params = orgId ? { organization_id: orgId } : {};
      return apiClient.get('/courses', { params }).then(res => res.data.data || []);
    },
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });

  const availableCourses = useMemo(() => {
    const enrolledIds = new Set(enrolments.map(e => e.course_id || e.course?.id));
    return allCourses.filter(c => c.status === 'PUBLISHED' && !c.is_template && !enrolledIds.has(c.id));
  }, [allCourses, enrolments]);

  const assignCourseMutation = useMutation({
    mutationFn: (courseId) => {
      const payload = { user_id: user.id, course_id: courseId };
      if (orgId) payload.organization_id = orgId;
      const config = orgId ? { params: { organization_id: orgId } } : undefined;
      return apiClient.post('/course-enrolments', payload, config);
    },
    onSuccess: () => {
      toast({ title: "Course Assigned", description: "Course assigned to learner successfully." });
      setAssignError("");
      setSelectedCourseId("");
      setIsAssigning(false);
      refetchEnrolments();
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      queryClient.invalidateQueries({ queryKey: ['course-enrolments'] });
      queryClient.invalidateQueries({ queryKey: ['learner-enrolments'] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      const errData = err.response?.data?.error;
      const msg =
        (typeof errData === 'object' ? errData?.message : errData) ||
        err.message ||
        "Failed to assign course";
      setAssignError(msg);
      toast({ title: "Assignment Failed", description: msg, variant: "destructive" });
    }
  });

  const unassignCourseMutation = useMutation({
    mutationFn: (enrolmentId) => {
      const config = orgId ? { params: { organization_id: orgId } } : undefined;
      return apiClient.delete(`/course-enrolments/${enrolmentId}`, config);
    },
    onSuccess: () => {
      toast({ title: "Course Unassigned", description: "Course removed from learner." });
      setRemoving(null);
      refetchEnrolments();
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      queryClient.invalidateQueries({ queryKey: ['course-enrolments'] });
      queryClient.invalidateQueries({ queryKey: ['learner-enrolments'] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      const errData = err.response?.data?.error;
      const msg =
        (typeof errData === 'object' ? errData?.message : errData) ||
        err.message ||
        "Failed to unassign course";
      toast({ title: "Unassign Failed", description: msg, variant: "destructive" });
    }
  });

  const reminderMutation = useMutation({
    mutationFn: () => apiClient.post('/compliance/remind', {
      userId: user.id,
      ...(orgId ? { organization_id: orgId } : {}),
      message: 'You have training or certificates that need your attention.'
    }),
    onSuccess: () => toast({ title: "Reminder Sent", description: `Email sent to ${user.name}.` }),
    onError: (err) => {
      const errData = err.response?.data?.error;
      toast({
        title: "Reminder not sent",
        description: (typeof errData === 'object' ? errData?.message : errData) || "Please check your connection and try again.",
        variant: "destructive"
      });
    }
  });

  if (!user) return null;

  const handleAssignCourse = () => {
    if (!selectedCourseId) return;
    setAssignError("");
    assignCourseMutation.mutate(selectedCourseId);
  };

  const complianceReasons = certs.filter(c => c.status === 'expired').map(c => `${c.title} has expired.`);
  if (certsLoaded && complianceReasons.length === 0) {
    complianceReasons.push(certs.length ? "No certificates have expired." : "No certificates on record yet.");
  }

  const risk = RISK_CFG[user.riskLevel] || RISK_CFG.low;

  const scoreColor = scoreText(user.complianceScore);
  const circumference = 2 * Math.PI * 28;
  const dashOffset = circumference * (1 - (user.complianceScore || 0) / 100);

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="w-full max-w-lg bg-white shadow-2xl flex flex-col animate-slide-in overflow-hidden">

        {/* Header */}
        <div className="bg-gradient-to-br from-slate-900 to-blue-950 p-5 flex items-start justify-between gap-4 flex-shrink-0">
          <div className="flex items-center gap-4">
            <div className={`w-14 h-14 rounded-2xl ${user.avatarColor} flex items-center justify-center text-white font-bold text-xl shadow-lg flex-shrink-0`}>
              {user.avatar}
            </div>
            <div>
              <h2 className="font-heading font-bold text-lg text-white">{user.name}</h2>
              <p className="text-blue-300 text-sm">{user.role}</p>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${risk.bg} ${risk.text} ${risk.border}`}>{risk.label}</span>
                <span className="text-[9px] font-mono text-slate-500">{user.passportId}</span>
              </div>
            </div>
          </div>
          <button onClick={onClose} className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20 flex-shrink-0">
            <X size={14} />
          </button>
        </div>

        {/* Score strip */}
        <div className="bg-white border-b border-slate-100 px-5 py-3 flex items-center gap-4">
          <svg className="w-14 h-14 -rotate-90 flex-shrink-0" viewBox="0 0 64 64">
            <circle cx="32" cy="32" r="28" fill="none" stroke="#f1f5f9" strokeWidth="7" />
            <circle cx="32" cy="32" r="28" fill="none" strokeWidth="7" strokeLinecap="round"
              stroke={user.complianceScore >= 90 ? "#10b981" : user.complianceScore >= 75 ? "#f59e0b" : "#ef4444"}
              strokeDasharray={circumference} strokeDashoffset={dashOffset}
              style={{ transition: "stroke-dashoffset 1s ease" }}
            />
          </svg>
          <div className="flex-1">
            <p className={`text-2xl font-heading font-bold ${scoreColor}`}>{formatPercent(user.complianceScore)}</p>
            <p className="text-xs text-slate-500">Compliance score</p>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs text-slate-500 flex-shrink-0">
            <span>📜 {user.certificates} certs</span>
            <span>⏰ {user.cpdHours}h CPD</span>
            <span>✅ {user.mandatoryPct === null ? "No mandatory courses" : `${user.mandatoryPct}% mandatory`}</span>
          </div>
        </div>

        {/* Inner tabs */}
        <div className="flex border-b border-slate-100 flex-shrink-0 overflow-x-auto">
          {[["overview","Overview"],["courses","Courses"],["certs","Certificates"],["compliance","Compliance"],["activity","Activity"]].map(([k,l]) => (
            <button key={k} onClick={() => setInnerTab(k)}
              className={`px-4 py-2.5 text-xs font-semibold border-b-2 -mb-px whitespace-nowrap transition-colors ${innerTab === k ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-700"}`}>
              {l}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {innerTab === "overview" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: "CPD Hours", value: user.cpdHours+"h", icon: Award, bg: "bg-indigo-50", text: "text-indigo-700" },
                  { label: "Certificates", value: user.certificates, icon: Shield, bg: "bg-blue-50", text: "text-blue-700" },
                  { label: "Average Quiz Score", value: formatPercent(user.averageScore), icon: TrendingUp, bg: "bg-violet-50", text: "text-violet-700" },
                  { label: "Renewals Due", value: user.renewalsDue, icon: RefreshCw, bg: "bg-amber-50", text: "text-amber-700" },
                ].map(s => {
                  const Icon = s.icon;
                  return (
                    <div key={s.label} className={`rounded-xl p-3 ${s.bg} text-center`}>
                      <Icon size={16} className={`${s.text} mx-auto mb-1`} />
                      <p className={`text-lg font-bold ${s.text}`}>{s.value}</p>
                      <p className="text-[10px] text-slate-500">{s.label}</p>
                    </div>
                  );
                })}
              </div>
              <div className="bg-slate-50 rounded-xl p-3 space-y-1.5">
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Contact</p>
                <div className="flex items-center gap-2 text-xs text-slate-600"><Mail size={12} className="text-slate-400" />{user.email}</div>
                <div className="flex items-center gap-2 text-xs text-slate-600"><Clock size={12} className="text-slate-400" />Last active: {user.lastActivity}</div>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Compliance Summary</p>
                {complianceReasons.map((r, i) => (
                  <p key={i} className="text-xs text-slate-700 py-1 border-b border-slate-100 last:border-0">{r}</p>
                ))}
              </div>
            </>
          )}

          {innerTab === "courses" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-blue-600 font-bold">⚡ Assigned Training</span>
                <button 
                  onClick={() => setIsAssigning(!isAssigning)}
                  className="text-xs font-semibold bg-blue-50 text-blue-600 px-3 py-1.5 rounded-lg hover:bg-blue-100 transition-colors"
                >
                  {isAssigning ? 'Cancel' : '+ Assign New'}
                </button>
              </div>

              {isAssigning && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-4">
                  <p className="text-xs font-bold text-slate-700 mb-2">Select a course to assign:</p>
                  {availableCourses.length === 0 ? (
                    <p className="text-xs text-slate-500 py-2">
                      {allCourses.length === 0
                        ? "No courses available in this organisation."
                        : "All available courses are already assigned to this learner."}
                    </p>
                  ) : (
                    <>
                      <select 
                        className="w-full text-sm border-slate-200 rounded-lg mb-3 p-2 bg-white focus:ring-blue-500 focus:border-blue-500"
                        value={selectedCourseId}
                        onChange={e => {
                          setSelectedCourseId(e.target.value);
                          if (assignError) setAssignError("");
                        }}
                      >
                        <option value="">-- Choose Course --</option>
                        {availableCourses.map(c => (
                          <option key={c.id} value={c.id}>{c.title}</option>
                        ))}
                      </select>
                      {assignError && (
                        <p className="text-xs text-red-600 mb-2 font-medium">{assignError}</p>
                      )}
                      <button 
                        onClick={handleAssignCourse}
                        disabled={!selectedCourseId || assignCourseMutation.isPending}
                        className="w-full h-8 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                      >
                        {assignCourseMutation.isPending ? 'Assigning...' : 'Assign Course'}
                      </button>
                    </>
                  )}
                </div>
              )}

              {enrolments.length === 0 && !isAssigning && <p className="text-xs text-slate-400 text-center py-4">No courses assigned</p>}
              
              <div className="space-y-2">
                {enrolments.map(enrolment => (
                  <div key={enrolment.id} className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-white shadow-sm">
                    <div className="w-10 h-10 rounded-lg bg-slate-100 flex-shrink-0 overflow-hidden">
                      {enrolment.course?.thumbnail_url ? (
                        <img src={enrolment.course.thumbnail_url} className="w-full h-full object-cover" />
                      ) : (
                        <BookOpen className="w-5 h-5 m-2.5 text-slate-400" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-slate-800 truncate">{enrolment.course?.title}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                          enrolment.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700' :
                          enrolment.status === 'IN_PROGRESS' ? 'bg-blue-100 text-blue-700' :
                          'bg-slate-100 text-slate-700'
                        }`}>
                          {enrolment.status}
                        </span>
                        {enrolment.status === 'IN_PROGRESS' && (
                          <span className="text-[10px] text-slate-500">{enrolment.progress_percent}%</span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRemoving(enrolment)}
                      disabled={unassignCourseMutation.isPending}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors flex-shrink-0 disabled:opacity-50"
                      title="Unassign Course"
                      aria-label={`Unassign ${enrolment.course?.title || "this course"}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {innerTab === "certs" && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-[10px] text-emerald-600 font-bold">
                <span>🔄 Synced with CPD Hub & Compliance Hub</span>
              </div>
              {certs.length === 0 && <p className="text-xs text-slate-400 text-center py-4">No certificates on record</p>}
              {certs.map(c => {
                const days = daysUntil(c.expiry);
                return (
                  <div key={c.id} className={`flex items-center gap-3 p-3 rounded-xl border ${c.status === "expired" ? "bg-red-50 border-red-200" : c.status === "expiring_soon" ? "bg-amber-50 border-amber-200" : "bg-emerald-50 border-emerald-200"}`}>
                    {c.status === "expired" ? <Clock size={13} className="text-red-500 flex-shrink-0" />
                      : c.status === "expiring_soon" ? <AlertTriangle size={13} className="text-amber-500 flex-shrink-0" />
                      : <CheckCircle2 size={13} className="text-emerald-500 flex-shrink-0" />}
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-slate-800 truncate">{c.title}</p>
                      <p className="text-[10px] text-slate-500">{c.provider} · {c.expiry ? fmt(c.expiry) : "No expiry"}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className={`text-[10px] font-bold ${c.status === "expired" ? "text-red-600" : c.status === "expiring_soon" ? "text-amber-600" : "text-emerald-600"}`}>
                        {c.status === "expired" ? "Expired" : c.expiry ? `${days}d` : "Valid"}
                      </p>
                      {c.mandatory && <span className="text-[8px] text-red-500 font-bold">Mandatory</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {innerTab === "compliance" && (
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 text-[10px] text-blue-600 font-bold">
                <span>⚡ Synced with Compliance Hub</span>
              </div>
              <div className="space-y-2">
                {complianceReasons.map((r, i) => (
                  <div key={i} className="bg-slate-50 rounded-xl p-3 text-xs text-slate-700">{r}</div>
                ))}
              </div>
              {user.riskLevel !== "low" && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-3">
                  <p className="text-xs font-bold text-red-700 mb-2">⚠️ Why is this staff member at risk?</p>
                  {user.riskLevel === "high" && (
                    <p className="text-xs text-red-600">
                      {user.name} has an expired certificate, or fewer than 75% of their courses are completed and in date.
                    </p>
                  )}
                  {user.riskLevel === "medium" && (
                    <p className="text-xs text-amber-700">
                      {user.name} still has some courses to complete.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {innerTab === "activity" && (
            <div>
              {canSeeAudit ? <AuditLog userId={user.id} /> : <p className="text-sm text-slate-500 text-center py-4">Only administrators can see account activity.</p>}
            </div>
          )}
        </div>

        {removing && (
          <ConfirmDialog
            title={`Unassign "${removing.course?.title || "this course"}"?`}
            confirmLabel="Unassign course"
            busy={unassignCourseMutation.isPending}
            onClose={() => setRemoving(null)}
            onConfirm={() => unassignCourseMutation.mutate(removing.id)}
          >
            <p>{removing.status === "ENROLLED" ? "It has not been started, so nothing will be lost." : "Their progress and result in this course will be deleted and cannot be brought back."}</p>
          </ConfirmDialog>
        )}

        {/* Actions footer */}
        <div className="border-t border-slate-100 p-4 space-y-2 flex-shrink-0">
          <div className="grid grid-cols-2 gap-2">
            <Link to="/professional-passport">
              <button className="w-full h-8 text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 rounded-lg hover:bg-blue-100 flex items-center justify-center gap-1 transition-colors">
                <ExternalLink size={10} /> Passport
              </button>
            </Link>
            <Link to="/compliance-hub">
              <button className="w-full h-8 text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200 rounded-lg hover:bg-red-100 flex items-center justify-center gap-1 transition-colors">
                <Shield size={10} /> Compliance
              </button>
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => { setInnerTab("courses"); setIsAssigning(true); }} className="h-8 text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 rounded-lg hover:bg-amber-100 flex items-center justify-center gap-1 transition-colors">
              <BookOpen size={10} /> Assign Course
            </button>
            <button
              onClick={() => reminderMutation.mutate()}
              disabled={reminderMutation.isPending}
              className="h-8 text-[10px] font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-500 disabled:opacity-50 flex items-center justify-center gap-1 transition-colors"
            >
              <Send size={10} /> {reminderMutation.isPending ? "Sending..." : "Send Reminder"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}