// @ts-nocheck
import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Users,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  BookOpen,
  Award,
  Plus,
  Upload,
  Download,
  Search,
  X,
  ChevronDown,
  Loader2,
  Building2,
  FileSpreadsheet,
  Send,
} from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import {
  LEVEL_SYSTEM,
  ROLE_OPTIONS,
  ROLE_TEMPLATES,
  TEMPLATE_SHORTCUTS,
  ACCOUNT_STATUS_MAP,
  COMPLIANCE_STATUS_MAP,
  loadProPassportDirectory,
  calculateAllMembers,
  createMember,
  exportMembersCsv,
  parseCsvText,
  validateCsvRows,
  relativeTime,
} from "@/lib/proPassportService";

// Filter predicates
const TAB_FILTERS = {
  all: () => true,
  compliant: e => e.complianceStatus === "compliant",
  due_soon: e => e.complianceStatus === "due_soon",
  high_risk: e => e.complianceStatus === "high_risk",
  cpd: e => e.cpdHours > 0,
  certs: e => e.certCount > 0,
};

// Form defaults
const INITIAL_MEMBER_FORM = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  role_label: "",
  start_date: "",
  account_status: "invited",
  member_type: "foster_carer",
  employee_id: "",
  approval_date: "",
  ssw_name: "",
  team_location: "",
  training_profile: "foster_carer_core",
  certificates: [],
  cpd: [],
};

const STEP_TITLES = [
  "Basic Details",
  "Professional Details",
  "Training & Compliance Setup",
];

const SELECT_STYLE =
  "h-9 px-2.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm";
const INPUT_STYLE =
  "w-full h-9 px-3 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm";
const STICKY_COL_CLASS =
  "px-4 py-3 sticky right-0 z-10 border-l border-slate-100 shadow-[-6px_0_8px_-6px_rgba(15,23,42,0.12)]";

function ScoreText({ score }) {
  const color =
    score >= 90 ? "text-emerald-600" : score >= 75 ? "text-amber-600" : "text-red-600";
  return <span className={`text-sm font-bold ${color}`}>{score}%</span>;
}

function StatusBadge({ map, value }) {
  const [label, classes] = map[value] || [
    value || "—",
    "bg-slate-100 text-slate-600 border-slate-200",
  ];
  return (
    <span
      className={`inline-flex items-center text-[11px] font-semibold rounded-full border px-2 py-0.5 whitespace-nowrap ${classes}`}
    >
      {label}
    </span>
  );
}

function LevelBadge({ level }) {
  if (!level) return null;
  return (
    <span
      className={`inline-flex items-center gap-1 text-[11px] font-bold rounded-full border px-2 py-0.5 whitespace-nowrap ${level.bg} ${level.border} ${level.text}`}
    >
      {level.icon} {level.name}
    </span>
  );
}

function FieldGroup({ label, children, error }) {
  return (
    <div>
      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
        {label}
      </label>
      {children}
      {error && <p className="text-[11px] text-red-600 mt-1 font-semibold">{error}</p>}
    </div>
  );
}

function ModalWrapper({ title, subtitle, onClose, children, footer, wide }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div
        className={`bg-white rounded-2xl shadow-2xl w-full ${
          wide ? "max-w-2xl" : "max-w-md"
        } max-h-[90vh] flex flex-col border border-slate-200`}
      >
        <div className="p-5 border-b border-slate-100 flex items-start justify-between gap-3">
          <div>
            <h2 className="font-heading font-bold text-slate-900 text-lg">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 hover:bg-slate-200 transition-colors"
          >
            <X size={15} />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
        {footer && <div className="p-5 border-t border-slate-100 flex gap-3">{footer}</div>}
      </div>
    </div>
  );
}

export default function ProPassport() {
  const { user, organisationId, organisation } = useAuth() || {};
  const navigate = useNavigate();

  const [membersData, setMembersData] = useState(null);
  const [activeTab, setActiveTab] = useState("all");
  const [filters, setFilters] = useState({
    search: "",
    role: "",
    level: "",
    account: "",
    compliance: "",
  });
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState(null); // 'add' | 'import' | null

  const loadData = () => {
    if (!organisationId) return;
    loadProPassportDirectory(organisationId)
      .then(raw => setMembersData(calculateAllMembers(raw)))
      .catch(err => {
        console.error("Pro Passport load error:", err);
        setMembersData([]);
      });
  };

  useEffect(() => {
    if (organisationId) {
      loadData();
    }
  }, [organisationId]);

  useEffect(() => {
    setPage(1);
  }, [activeTab, filters]);

  const filteredMembers = useMemo(() => {
    return (membersData || []).filter(item => {
      const m = item.member;
      const tabMatch = TAB_FILTERS[activeTab] ? TAB_FILTERS[activeTab](item) : true;
      const searchMatch =
        !filters.search ||
        m.full_name?.toLowerCase().includes(filters.search.toLowerCase()) ||
        m.email?.toLowerCase().includes(filters.search.toLowerCase()) ||
        m.member_id?.toLowerCase().includes(filters.search.toLowerCase());
      const roleMatch = !filters.role || m.role_label === filters.role;
      const levelMatch = !filters.level || item.level.name === filters.level;
      const accountMatch = !filters.account || m.account_status === filters.account;
      const complianceMatch = !filters.compliance || item.complianceStatus === filters.compliance;

      return tabMatch && searchMatch && roleMatch && levelMatch && accountMatch && complianceMatch;
    });
  }, [membersData, activeTab, filters]);

  const distinctRoles = useMemo(() => {
    return [...new Set((membersData || []).map(w => w.member.role_label).filter(Boolean))];
  }, [membersData]);

  const actorName = user?.full_name || user?.email || "Manager";

  // Summary Metrics Pills
  const summaryTabs = useMemo(() => {
    const list = membersData || [];
    return [
      {
        key: "all",
        label: "Total Members",
        value: list.length,
        icon: Users,
        bg: "bg-blue-600",
      },
      {
        key: "compliant",
        label: "Fully Compliant",
        value: list.filter(i => i.complianceStatus === "compliant").length,
        icon: CheckCircle2,
        bg: "bg-emerald-600",
      },
      {
        key: "due_soon",
        label: "Due Soon",
        value: list.filter(i => i.complianceStatus === "due_soon").length,
        icon: AlertTriangle,
        bg: "bg-amber-500",
      },
      {
        key: "high_risk",
        label: "High Risk",
        value: list.filter(i => i.complianceStatus === "high_risk").length,
        icon: AlertCircle,
        bg: "bg-red-600",
      },
      {
        key: "cpd",
        label: "Total CPD Hours",
        value: `${list.reduce((acc, a) => acc + (a.cpdHours || 0), 0)}h`,
        icon: BookOpen,
        bg: "bg-indigo-600",
      },
      {
        key: "certs",
        label: "Certificates",
        value: list.reduce((acc, a) => acc + (a.certCount || 0), 0),
        icon: Award,
        bg: "bg-violet-600",
      },
    ];
  }, [membersData]);

  if (!organisationId) {
    return (
      <div className="p-6 max-w-lg mx-auto mt-10">
        <div className="card p-6 space-y-4 text-center bg-white border border-slate-200">
          <div className="w-12 h-12 rounded-xl bg-blue-600 flex items-center justify-center mx-auto text-white">
            <Building2 size={24} />
          </div>
          <div>
            <h2 className="font-heading font-bold text-xl text-slate-900">
              Organisation Setup Required
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Your account is not linked to an active organisation yet. Select or join an organisation to view and manage Pro Passports.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const isFilterActive =
    Boolean(filters.search || filters.role || filters.level || filters.account || filters.compliance);

  return (
    <div className="p-4 md:p-6 space-y-5 animate-fade-in max-w-[1440px] mx-auto">
      {/* Page Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-heading font-bold text-2xl text-slate-900 tracking-tight">
            Pro Passport
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage professional records, learning, development and compliance across your organisation
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setModal("add")}
            className="h-9 px-4 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-500 flex items-center gap-2 transition-colors shadow-sm"
          >
            <Plus size={14} /> Add Member
          </button>
          <button
            onClick={() => setModal("import")}
            className="h-9 px-4 text-sm font-semibold bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition-colors shadow-sm"
          >
            <Upload size={14} /> Import Members
          </button>
          <button
            onClick={() => exportMembersCsv(filteredMembers)}
            disabled={!filteredMembers.length}
            className="h-9 px-4 text-sm font-semibold bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 disabled:opacity-50 flex items-center gap-2 transition-colors shadow-sm"
          >
            <Download size={14} /> Export
          </button>
        </div>
      </div>

      {membersData === null ? (
        <div className="flex items-center justify-center h-64 bg-white rounded-2xl border border-slate-100">
          <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
        </div>
      ) : (
        <>
          {/* Summary Metric KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            {summaryTabs.map(({ key, label, value, icon: Icon, bg }) => (
              <button
                key={key}
                onClick={() => setActiveTab(key)}
                className={`card p-4 text-left transition-all hover:shadow-md bg-white ${
                  activeTab === key ? "ring-2 ring-blue-600 border-blue-600" : ""
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide truncate">
                    {label}
                  </p>
                  <div className={`w-7 h-7 rounded-lg ${bg} flex items-center justify-center flex-shrink-0`}>
                    <Icon size={14} className="text-white" />
                  </div>
                </div>
                <p className="font-heading font-bold text-2xl text-slate-900">{value}</p>
              </button>
            ))}
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center gap-2 bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
            <div className="relative flex-1 min-w-[220px]">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={filters.search}
                onChange={e => setFilters(f => ({ ...f, search: e.target.value }))}
                placeholder="Search by member name, email or ID…"
                className="w-full h-9 pl-9 pr-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <select
              value={filters.role}
              onChange={e => setFilters(f => ({ ...f, role: e.target.value }))}
              className={SELECT_STYLE}
            >
              <option value="">All roles</option>
              {distinctRoles.map(r => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <select
              value={filters.level}
              onChange={e => setFilters(f => ({ ...f, level: e.target.value }))}
              className={SELECT_STYLE}
            >
              <option value="">All levels</option>
              {LEVEL_SYSTEM.map(lvl => (
                <option key={lvl.name} value={lvl.name}>
                  {lvl.name}
                </option>
              ))}
            </select>
            <select
              value={filters.account}
              onChange={e => setFilters(f => ({ ...f, account: e.target.value }))}
              className={SELECT_STYLE}
            >
              <option value="">Any account status</option>
              <option value="invited">Invited</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
              <option value="archived">Archived</option>
            </select>
            <select
              value={filters.compliance}
              onChange={e => setFilters(f => ({ ...f, compliance: e.target.value }))}
              className={SELECT_STYLE}
            >
              <option value="">Any compliance</option>
              <option value="compliant">Compliant</option>
              <option value="due_soon">Due Soon</option>
              <option value="non_compliant">Non-Compliant</option>
              <option value="high_risk">High Risk</option>
            </select>
            {isFilterActive && (
              <button
                onClick={() =>
                  setFilters({ search: "", role: "", level: "", account: "", compliance: "" })
                }
                className="h-9 px-3 text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1 transition-colors"
              >
                <X size={13} /> Clear
              </button>
            )}
          </div>

          {/* Members Table */}
          <MembersTable rows={filteredMembers} page={page} setPage={setPage} />
        </>
      )}

      {/* Add Member Modal */}
      {modal === "add" && (
        <AddMemberWizard
          organisationId={organisationId}
          actor={actorName}
          onClose={() => setModal(null)}
          onCreated={newMember => {
            setModal(null);
            navigate(`/pro-passport/${newMember.id}`);
          }}
        />
      )}

      {/* Import Members Modal */}
      {modal === "import" && (
        <ImportMembersModal
          organisationId={organisationId}
          actor={actorName}
          existingEmails={new Set((membersData || []).map(w => w.member.email?.toLowerCase()))}
          onClose={() => setModal(null)}
          onDone={() => {
            setModal(null);
            loadData();
          }}
        />
      )}
    </div>
  );
}

// ─── Members Table & Mobile Card View ─────────────────────────────────────────
function MembersTable({ rows = [], page = 1, setPage, pageSize = 10 }) {
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const pageRows = rows.slice((page - 1) * pageSize, page * pageSize);

  if (rows.length === 0) {
    return (
      <div className="card py-16 text-center bg-white border border-slate-200">
        <Users size={36} className="mx-auto text-slate-300 mb-2" />
        <p className="text-base font-bold text-slate-700">No members found</p>
        <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
          Add a member or adjust your search filters to find registered workforce records.
        </p>
      </div>
    );
  }

  return (
    <div className="card overflow-hidden bg-white border border-slate-200 shadow-sm">
      {/* Mobile Card Layout */}
      <div className="lg:hidden divide-y divide-slate-100">
        {pageRows.map(row => (
          <MobileMemberCard key={row.member.id} r={row} />
        ))}
      </div>

      {/* Desktop Table View */}
      <div className="hidden lg:block overflow-x-auto max-w-full">
        <table className="w-full min-w-[840px]">
          <thead className="bg-slate-50 border-b border-slate-100">
            <tr>
              {[
                ["Member", ""],
                ["Role", ""],
                ["Compliance", ""],
                ["CPD Hours", "hidden xl:table-cell"],
                ["Certificates", "hidden xl:table-cell"],
                ["Professional Level", ""],
                ["Last Activity", "hidden 2xl:table-cell"],
                ["Account", ""],
                ["Compliance Status", ""],
                ["Actions", `${STICKY_COL_CLASS} bg-slate-50 text-right`],
              ].map(([header, cls]) => (
                <th
                  key={header}
                  className={`text-left px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider whitespace-nowrap ${cls}`}
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {pageRows.map(row => {
              const m = row.member;
              const initials = (m.full_name || "?")
                .split(" ")
                .map(w => w[0])
                .join("")
                .slice(0, 2)
                .toUpperCase();

              return (
                <tr key={m.id} className="group hover:bg-blue-50/30 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0 shadow-sm">
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{m.full_name}</p>
                        <p className="text-[10px] font-mono text-slate-400">{m.member_id}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{m.role_label || "—"}</td>
                  <td className="px-4 py-3">
                    <ScoreText score={row.score} />
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-slate-700 hidden xl:table-cell">
                    {row.cpdHours}h
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-slate-700 hidden xl:table-cell">
                    {row.certCount}
                  </td>
                  <td className="px-4 py-3">
                    <LevelBadge level={row.level} />
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500 hidden 2xl:table-cell">
                    {relativeTime(m.last_activity_date || m.updated_date)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge map={ACCOUNT_STATUS_MAP} value={m.account_status} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge map={COMPLIANCE_STATUS_MAP} value={row.complianceStatus} />
                  </td>
                  <td className={`${STICKY_COL_CLASS} bg-white group-hover:bg-blue-50/30 text-right`}>
                    <Link
                      to={`/pro-passport/${m.id}`}
                      className="h-8 px-3 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-500 inline-flex items-center whitespace-nowrap transition-colors shadow-sm"
                    >
                      View Passport
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 text-xs text-slate-500">
        <span>
          Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, rows.length)} of {rows.length}
        </span>
        <div className="flex items-center gap-1">
          <button
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
            className="h-8 px-3 border border-slate-200 rounded-lg disabled:opacity-40 hover:bg-slate-50 font-semibold"
          >
            Previous
          </button>
          <span className="h-8 px-3 flex items-center font-bold text-slate-700">
            {page} / {totalPages}
          </span>
          <button
            disabled={page === totalPages}
            onClick={() => setPage(page + 1)}
            className="h-8 px-3 border border-slate-200 rounded-lg disabled:opacity-40 hover:bg-slate-50 font-semibold"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

function MobileMemberCard({ r }) {
  const [open, setOpen] = useState(false);
  const m = r.member;
  const initials = (m.full_name || "?")
    .split(" ")
    .map(w => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-slate-900 truncate">{m.full_name}</p>
          <p className="text-xs text-slate-500 truncate">
            {m.role_label || "—"} · <span className="font-mono text-[10px]">{m.member_id}</span>
          </p>
        </div>
        <ScoreText score={r.score} />
      </div>

      <div className="flex flex-wrap gap-1.5">
        <LevelBadge level={r.level} />
        <StatusBadge map={ACCOUNT_STATUS_MAP} value={m.account_status} />
        <StatusBadge map={COMPLIANCE_STATUS_MAP} value={r.complianceStatus} />
      </div>

      {open && (
        <div className="grid grid-cols-3 gap-2 text-xs bg-slate-50 rounded-lg p-3">
          <div>
            <p className="text-slate-400">CPD Hours</p>
            <p className="font-semibold text-slate-700">{r.cpdHours}h</p>
          </div>
          <div>
            <p className="text-slate-400">Certificates</p>
            <p className="font-semibold text-slate-700">{r.certCount}</p>
          </div>
          <div>
            <p className="text-slate-400">Last Activity</p>
            <p className="font-semibold text-slate-700">
              {relativeTime(m.last_activity_date || m.updated_date)}
            </p>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          onClick={() => setOpen(!open)}
          className="text-xs font-semibold text-slate-500 hover:text-slate-700 inline-flex items-center gap-1"
        >
          More details <ChevronDown size={13} className={open ? "rotate-180 transition-transform" : "transition-transform"} />
        </button>
        <Link
          to={`/pro-passport/${m.id}`}
          className="h-8 px-3 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-500 inline-flex items-center"
        >
          View Passport
        </Link>
      </div>
    </div>
  );
}

// ─── Add Member Wizard Modal (3 Steps) ────────────────────────────────────────
function AddMemberWizard({ organisationId, actor, onClose, onCreated }) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(INITIAL_MEMBER_FORM);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const handleInput = field => e => {
    setForm(f => ({ ...f, [field]: e.target.value }));
  };

  const validateStep = () => {
    const errs = {};
    if (step === 1) {
      if (!form.first_name.trim()) errs.first_name = "Required";
      if (!form.last_name.trim()) errs.last_name = "Required";
      if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = "Enter a valid email";
      if (!form.role_label) errs.role_label = "Required";
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleNext = () => {
    if (validateStep()) setStep(s => s + 1);
  };

  const handleSubmit = async () => {
    setSaving(true);
    setSubmitError("");
    try {
      const created = await createMember(organisationId, form, actor);
      onCreated(created);
    } catch (err) {
      setSubmitError(err.message || "Could not create member");
      setSaving(false);
    }
  };

  const modalFooter = (
    <>
      {step > 1 && (
        <button
          onClick={() => setStep(s => s - 1)}
          className="flex-1 h-10 text-sm font-semibold border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 transition-colors"
        >
          ← Back
        </button>
      )}
      {step < 3 ? (
        <button
          onClick={handleNext}
          className="flex-1 h-10 text-sm font-semibold bg-blue-600 text-white rounded-xl hover:bg-blue-500 transition-colors shadow-sm"
        >
          Next →
        </button>
      ) : (
        <button
          onClick={handleSubmit}
          disabled={saving}
          className="flex-1 h-10 text-sm font-semibold bg-blue-600 text-white rounded-xl hover:bg-blue-500 disabled:opacity-60 flex items-center justify-center gap-2 transition-colors shadow-sm"
        >
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
          Create Member & Send Invitation
        </button>
      )}
    </>
  );

  return (
    <ModalWrapper
      wide
      title="Add Member"
      subtitle={`Step ${step} of 3 — ${STEP_TITLES[step - 1]}`}
      onClose={onClose}
      footer={modalFooter}
    >
      {/* Progress Pills */}
      <div className="flex gap-1.5 mb-5">
        {[1, 2, 3].map(s => (
          <div
            key={s}
            className={`h-1.5 flex-1 rounded-full transition-colors ${
              step >= s ? "bg-blue-600" : "bg-slate-200"
            }`}
          />
        ))}
      </div>

      {step === 1 && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <FieldGroup label="First Name *" error={errors.first_name}>
              <input className={INPUT_STYLE} value={form.first_name} onChange={handleInput("first_name")} />
            </FieldGroup>
            <FieldGroup label="Last Name *" error={errors.last_name}>
              <input className={INPUT_STYLE} value={form.last_name} onChange={handleInput("last_name")} />
            </FieldGroup>
          </div>
          <FieldGroup label="Email *" error={errors.email}>
            <input type="email" className={INPUT_STYLE} value={form.email} onChange={handleInput("email")} />
          </FieldGroup>
          <div className="grid grid-cols-2 gap-3">
            <FieldGroup label="Mobile Phone">
              <input className={INPUT_STYLE} value={form.phone} onChange={handleInput("phone")} />
            </FieldGroup>
            <FieldGroup label="Role *" error={errors.role_label}>
              <select className={INPUT_STYLE} value={form.role_label} onChange={handleInput("role_label")}>
                <option value="">Select role…</option>
                {ROLE_OPTIONS.map(r => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </FieldGroup>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FieldGroup label="Start Date">
              <input type="date" className={INPUT_STYLE} value={form.start_date} onChange={handleInput("start_date")} />
            </FieldGroup>
            <FieldGroup label="Account Status">
              <select className={INPUT_STYLE} value={form.account_status} onChange={handleInput("account_status")}>
                <option value="invited">Invited</option>
                <option value="active">Active</option>
              </select>
            </FieldGroup>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-3">
          <FieldGroup label="Member Classification *">
            <select className={INPUT_STYLE} value={form.member_type} onChange={handleInput("member_type")}>
              <option value="foster_carer">Foster Carer</option>
              <option value="learner">Learner</option>
              <option value="staff">Staff</option>
            </select>
          </FieldGroup>
          <div className="grid grid-cols-2 gap-3">
            <FieldGroup label="Employee / Carer ID">
              <input className={INPUT_STYLE} value={form.employee_id} onChange={handleInput("employee_id")} />
            </FieldGroup>
            <FieldGroup label="Approval Date">
              <input type="date" className={INPUT_STYLE} value={form.approval_date} onChange={handleInput("approval_date")} />
            </FieldGroup>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FieldGroup label="Supervising Social Worker">
              <input className={INPUT_STYLE} value={form.ssw_name} onChange={handleInput("ssw_name")} />
            </FieldGroup>
            <FieldGroup label="Team / Jurisdiction">
              <input className={INPUT_STYLE} value={form.team_location} onChange={handleInput("team_location")} />
            </FieldGroup>
          </div>
          <FieldGroup label="Training Profile Template">
            <select className={INPUT_STYLE} value={form.training_profile} onChange={handleInput("training_profile")}>
              <option value="">None</option>
              {Object.entries(ROLE_TEMPLATES).map(([key, val]) => (
                <option key={key} value={key}>
                  {val.label}
                </option>
              ))}
            </select>
          </FieldGroup>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl">
            <h4 className="text-xs font-bold text-blue-900 uppercase tracking-wider mb-1">
              Automated Compliance Configuration
            </h4>
            <p className="text-xs text-blue-700">
              Selected Profile: <b>{ROLE_TEMPLATES[form.training_profile]?.label || "Custom"}</b>. Upon creation, statutory requirements will automatically be scheduled and assigned to the member&apos;s Pro Passport.
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Assigned Core Mandatory Modules (
              {ROLE_TEMPLATES[form.training_profile]?.requirements?.length || 0})
            </p>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
              {ROLE_TEMPLATES[form.training_profile]?.requirements?.map((req, i) => (
                <div key={i} className="p-3 text-xs flex items-center justify-between">
                  <span className="font-semibold text-slate-800">{req.title}</span>
                  <span className="text-[10px] text-slate-500 font-medium">
                    Renews every {req.renewalMonths}m
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {submitError && (
        <p className="mt-4 text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg p-2.5 font-semibold">
          {submitError}
        </p>
      )}
    </ModalWrapper>
  );
}

// ─── Import Members Modal (CSV upload) ────────────────────────────────────────
function ImportMembersModal({ organisationId, actor, existingEmails, onClose, onDone }) {
  const [parsedData, setParsedData] = useState(null);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);

  const handleFileUpload = async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const rows = parseCsvText(text);
    setParsedData(validateCsvRows(rows, existingEmails));
  };

  const validRows = parsedData?.filter(r => r.errors.length === 0) || [];
  const errorRows = parsedData?.filter(r => r.errors.length > 0) || [];

  const handleConfirmImport = async () => {
    setImporting(true);
    let ok = 0;
    const failed = [];

    for (const r of validRows) {
      try {
        await createMember(
          organisationId,
          { ...r.data, account_status: "invited", certificates: [], cpd: [] },
          actor
        );
        ok++;
      } catch (err) {
        failed.push(`${r.data.email}: ${err.message}`);
      }
    }

    setResult({ ok, failed });
    setImporting(false);
  };

  return (
    <ModalWrapper
      wide
      title="Import Members"
      subtitle="Upload CSV with columns: First Name, Last Name, Email, Mobile, Role, Start Date, Team / Location"
      onClose={result ? onDone : onClose}
      footer={
        result ? (
          <button
            onClick={onDone}
            className="flex-1 h-10 text-sm font-semibold bg-blue-600 text-white rounded-xl shadow-sm hover:bg-blue-500 transition-colors"
          >
            Done
          </button>
        ) : parsedData ? (
          <button
            onClick={handleConfirmImport}
            disabled={importing || !validRows.length}
            className="flex-1 h-10 text-sm font-semibold bg-blue-600 text-white rounded-xl disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm hover:bg-blue-500 transition-colors"
          >
            {importing && <Loader2 size={15} className="animate-spin" />}
            Confirm Import ({validRows.length}) & Send Invitations
          </button>
        ) : null
      }
    >
      {result ? (
        <div className="space-y-3 py-4">
          <p className="text-sm font-bold text-emerald-700 flex items-center gap-2">
            <CheckCircle2 size={18} className="text-emerald-600" /> {result.ok} member(s) successfully created and invited
          </p>
          {result.failed.map(f => (
            <p key={f} className="text-xs text-red-600">
              {f}
            </p>
          ))}
        </div>
      ) : parsedData ? (
        <div className="space-y-3">
          <p className="text-xs text-slate-600">
            <b className="text-emerald-600 font-bold">{validRows.length} valid</b> ·{" "}
            <b className="text-red-600 font-bold">{errorRows.length} with errors (will be skipped)</b>
          </p>
          <div className="border border-slate-200 rounded-xl overflow-hidden max-h-80 overflow-y-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  {["Name", "Email", "Role", "Status"].map(h => (
                    <th key={h} className="text-left px-3 py-2 font-bold text-slate-500 uppercase">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {parsedData.map((row, i) => (
                  <tr key={i} className={row.errors.length ? "bg-red-50/50" : ""}>
                    <td className="px-3 py-2 font-semibold">
                      {row.data.first_name} {row.data.last_name}
                    </td>
                    <td className="px-3 py-2 text-slate-600">{row.data.email}</td>
                    <td className="px-3 py-2 text-slate-600">{row.data.role_label}</td>
                    <td className="px-3 py-2">
                      {row.errors.length ? (
                        <span className="text-red-600 font-semibold">{row.errors.join(", ")}</span>
                      ) : (
                        <span className="text-emerald-600 font-bold">Ready</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <label className="block border-2 border-dashed border-slate-200 rounded-2xl p-10 text-center cursor-pointer hover:border-blue-400 hover:bg-blue-50/20 transition-all">
          <FileSpreadsheet size={32} className="mx-auto text-slate-400 mb-2" />
          <p className="text-sm text-slate-700 font-bold">Upload CSV file</p>
          <p className="text-xs text-slate-400 mt-1">Export Excel sheets as CSV before uploading</p>
          <input type="file" accept=".csv,text/csv" className="hidden" onChange={handleFileUpload} />
        </label>
      )}
    </ModalWrapper>
  );
}

