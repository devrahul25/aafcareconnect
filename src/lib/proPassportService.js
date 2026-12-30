// @ts-nocheck
import { apiClient } from "@/api/apiClient";

// ─── Professional Level System ────────────────────────────────────────────────
export const LEVEL_SYSTEM = [
  {
    name: "Bronze Practitioner",
    minPoints: 0,
    icon: "🥉",
    text: "text-amber-700",
    bg: "bg-amber-50",
    border: "border-amber-200",
    color: "from-amber-700 to-amber-500",
  },
  {
    name: "Silver Practitioner",
    minPoints: 40,
    icon: "🥈",
    text: "text-slate-600",
    bg: "bg-slate-100",
    border: "border-slate-200",
    color: "from-slate-500 to-slate-400",
  },
  {
    name: "Gold Practitioner",
    minPoints: 90,
    icon: "🥇",
    text: "text-amber-600",
    bg: "bg-yellow-50",
    border: "border-yellow-300",
    color: "from-amber-500 to-yellow-400",
  },
  {
    name: "Advanced Practitioner",
    minPoints: 160,
    icon: "⭐",
    text: "text-violet-700",
    bg: "bg-violet-50",
    border: "border-violet-200",
    color: "from-violet-600 to-indigo-600",
  },
];

// ─── Role Templates & Requirements ───────────────────────────────────────────
export const ROLE_TEMPLATES = {
  foster_carer_core: {
    label: "Foster Carer — Core Mandatory",
    requirements: [
      { title: "Safeguarding Children: Level 2", category: "Safeguarding", renewalMonths: 24, mandatory: true },
      { title: "Paediatric First Aid", category: "Health & Safety", renewalMonths: 36, mandatory: true },
      { title: "Safe Caring in the Home", category: "Safeguarding", renewalMonths: 24, mandatory: true },
      { title: "Equality, Diversity & Inclusion", category: "Equality & Diversity", renewalMonths: 36, mandatory: true },
      { title: "Fostering Regulations", category: "Legislation", renewalMonths: 36, mandatory: true },
      { title: "GDPR & Data Protection in Care", category: "Legislation", renewalMonths: 24, mandatory: true },
    ],
  },
  staff_core: {
    label: "Staff — Core Mandatory",
    requirements: [
      { title: "Safeguarding Children: Level 3", category: "Safeguarding", renewalMonths: 24, mandatory: true },
      { title: "GDPR & Data Protection in Care", category: "Legislation", renewalMonths: 24, mandatory: true },
      { title: "Equality, Diversity & Inclusion", category: "Equality & Diversity", renewalMonths: 36, mandatory: true },
      { title: "Health & Safety at Work", category: "Health & Safety", renewalMonths: 36, mandatory: true },
    ],
  },
  learner_basic: {
    label: "Learner — Induction",
    requirements: [
      { title: "Safeguarding Children: Level 1", category: "Safeguarding", renewalMonths: 36, mandatory: true },
      { title: "Equality, Diversity & Inclusion", category: "Equality & Diversity", renewalMonths: 36, mandatory: true },
    ],
  },
};

export const TEMPLATE_SHORTCUTS = {
  foster_carer: { label: "Foster Carer", profile: "foster_carer_core" },
  staff: { label: "Staff", profile: "staff_core" },
  learner: { label: "Learner", profile: "learner_basic" },
};

export const ROLE_OPTIONS = [
  "Foster Carer",
  "Supervising Social Worker",
  "Support Worker",
  "Manager",
  "Trainer",
  "Administrator",
  "Learner",
];

// ─── Status Badge Mappings ───────────────────────────────────────────────────
export const ACCOUNT_STATUS_MAP = {
  invited: ["Invited", "bg-blue-50 text-blue-700 border-blue-200"],
  active: ["Active", "bg-emerald-50 text-emerald-700 border-emerald-200"],
  suspended: ["Suspended", "bg-amber-50 text-amber-700 border-amber-200"],
  archived: ["Archived", "bg-slate-100 text-slate-500 border-slate-200"],
};

export const COMPLIANCE_STATUS_MAP = {
  compliant: ["Compliant", "bg-emerald-50 text-emerald-700 border-emerald-200"],
  due_soon: ["Due Soon", "bg-amber-50 text-amber-700 border-amber-200"],
  non_compliant: ["Non-Compliant", "bg-orange-50 text-orange-700 border-orange-200"],
  high_risk: ["High Risk", "bg-red-50 text-red-700 border-red-200"],
};

export const REQUIREMENT_STATUS_MAP = {
  valid: ["Valid", "bg-emerald-50 text-emerald-700 border-emerald-200"],
  completed: ["Completed", "bg-emerald-50 text-emerald-700 border-emerald-200"],
  in_progress: ["In Progress", "bg-blue-50 text-blue-700 border-blue-200"],
  due_soon: ["Due Soon", "bg-amber-50 text-amber-700 border-amber-200"],
  overdue: ["Overdue", "bg-orange-50 text-orange-700 border-orange-200"],
  expired: ["Expired", "bg-red-50 text-red-700 border-red-200"],
  missing: ["Missing", "bg-slate-100 text-slate-600 border-slate-200"],
  verified: ["Verified", "bg-emerald-50 text-emerald-700 border-emerald-200"],
  pending: ["Pending", "bg-amber-50 text-amber-700 border-amber-200"],
  unverified: ["Unverified", "bg-slate-100 text-slate-600 border-slate-200"],
};

export const SOURCE_LABELS = {
  aaf: "AAF CareConnect",
  organisation: "Organisation Added / External CPD",
  external: "Organisation Added / External CPD",
};

// ─── Helper Functions ─────────────────────────────────────────────────────────
export function daysUntil(dateStr) {
  if (!dateStr) return 0;
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86400000);
}

export function formatDate(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function relativeTime(dateStr) {
  if (!dateStr) return "—";
  const diffDays = Math.floor((Date.now() - new Date(dateStr).getTime()) / 86400000);
  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 30) return `${diffDays} days ago`;
  return formatDate(dateStr);
}

export function getStatusFromExpiry(expiryDate, warningDays = 60) {
  if (!expiryDate) return "valid";
  const days = daysUntil(expiryDate);
  if (days < 0) return "expired";
  if (days <= warningDays) return "due_soon";
  return "valid";
}

export function getAssignmentStatus(assignment) {
  if (assignment.progress_status === "completed") {
    const s = getStatusFromExpiry(assignment.expiry_date);
    return s === "valid" ? "completed" : s;
  }
  if (assignment.due_date && daysUntil(assignment.due_date) < 0) {
    return "overdue";
  }
  return "in_progress";
}

function findMatchingCertificate(assignment, certificates = []) {
  const reqTitle = (assignment.course_title || "").toLowerCase().trim();
  if (!reqTitle) return undefined;
  const matches = certificates.filter(c => {
    const certTitle = (c.title || "").toLowerCase().trim();
    return certTitle && (certTitle.includes(reqTitle) || reqTitle.includes(certTitle));
  });
  // The same title comes first, then the certificate that lasts longest (no expiry lasts for ever)
  const lasts = c => (c.expiry_date ? new Date(c.expiry_date).getTime() : Infinity);
  const exact = c => ((c.title || "").toLowerCase().trim() === reqTitle ? 1 : 0);
  return matches.sort((a, b) => exact(b) - exact(a) || (lasts(b) > lasts(a) ? 1 : lasts(b) < lasts(a) ? -1 : 0))[0];
}

export function computeRequirements(assignments = [], certificates = []) {
  return assignments
    .filter(a => a.mandatory)
    .map(a => {
      const match = findMatchingCertificate(a, certificates);
      let status = "missing";
      let expiry = null;

      if (a.progress_status === "completed") {
        status = getStatusFromExpiry(a.expiry_date);
        expiry = a.expiry_date;
      }

      if (match) {
        const certStatus = getStatusFromExpiry(match.expiry_date);
        const rank = { valid: 3, due_soon: 2, expired: 1, missing: 0 };
        if ((rank[certStatus] || 0) > (rank[status] || 0)) {
          status = certStatus;
          expiry = match.expiry_date;
        }
      }

      const risk = status === "expired" ? "high" : (status === "missing" || status === "due_soon") ? "medium" : "low";
      const action = {
        valid: "None",
        due_soon: "Assign renewal",
        expired: "Renew immediately",
        missing: "Complete training",
      }[status] || "Review";

      return {
        id: a.id,
        requirement: a.course_title,
        category: a.category,
        source: match ? match.title : a.course_title,
        status,
        expiry,
        risk,
        action,
        assignment: a,
      };
    });
}

/**
 * Exact FU calculation from beta.aafcareconnect.com:
 * Points = CPD hours + 5 per valid certificate + half of compliance score.
 */
export function calculateMemberMetrics(member, { assignments = [], certs = [], cpd = [] } = {}) {
  const reqs = computeRequirements(assignments, certs);
  const countByStatus = status => reqs.filter(r => r.status === status).length;

  const valid = countByStatus("valid");
  const dueSoon = countByStatus("due_soon");
  const expired = countByStatus("expired");
  const missing = countByStatus("missing");
  const total = reqs.length;

  const score = total ? Math.round(((valid + dueSoon) / total) * 100) : 100;
  const complianceStatus =
    expired > 0 ? "high_risk" : missing > 0 ? "non_compliant" : dueSoon > 0 ? "due_soon" : "compliant";

  const validCerts = certs.filter(c => getStatusFromExpiry(c.expiry_date) !== "expired");
  const cpdHours =
    certs.reduce((acc, c) => acc + (Number(c.cpd_hours) || 0), 0) +
    cpd.reduce((acc, r) => acc + (Number(r.hours) || 0), 0);

  const points = Math.round(cpdHours + validCerts.length * 5 + score * 0.5);

  let levelIdx = 0;
  for (let i = LEVEL_SYSTEM.length - 1; i >= 0; i--) {
    if (points >= LEVEL_SYSTEM[i].minPoints) {
      levelIdx = i;
      break;
    }
  }

  const currentLevel = LEVEL_SYSTEM[levelIdx];
  const nextLevel = LEVEL_SYSTEM[levelIdx + 1] || null;

  const levelProgress = nextLevel
    ? Math.min(100, Math.max(0, Math.round(((points - currentLevel.minPoints) / (nextLevel.minPoints - currentLevel.minPoints)) * 100)))
    : 100;

  const pointsToNext = nextLevel ? Math.max(0, nextLevel.minPoints - points) : 0;

  return {
    member,
    reqs,
    total,
    valid,
    dueSoon,
    expired,
    missing,
    score,
    complianceStatus,
    cpdHours,
    certCount: certs.length,
    validCertCount: validCerts.length,
    points,
    level: currentLevel,
    next: nextLevel,
    pointsToNext,
    levelProgress,
  };
}

export function calculateAllMembers({ members = [], assignments = [], certs = [], cpd = [] }) {
  const filterByMember = (arr, memberId) => arr.filter(item => item.member_id === memberId || item.user_id === memberId);
  return members.map(m =>
    calculateMemberMetrics(m, {
      assignments: filterByMember(assignments, m.id),
      certs: filterByMember(certs, m.id),
      cpd: filterByMember(cpd, m.id),
    })
  );
}

// ─── Local Storage Keys ───────────────────────────────────────────────────────
const STORAGE_PREFIX = "aaf_pro_passport_";

function getStorage(key, fallback = []) {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function setStorage(key, value) {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
  } catch (err) {
    console.error("Storage error:", err);
  }
}

/** The server's account status next to the passport's own words for it. */
const MEMBER_STATUS = { ACTIVE: "active", PENDING_APPROVAL: "invited", SUSPENDED: "suspended", INACTIVE: "archived" };

/** When a completed course runs out, worked out as the server does. Null when it never does. */
function courseExpiry(enrolment) {
  const months = enrolment.course?.expiry_months;
  if (enrolment.status !== "COMPLETED" || !months || enrolment.course.certificate_enabled === false) return null;
  const date = new Date(enrolment.completed_date || enrolment.updated_at);
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + months);
  // 31 August plus six months is the end of February, not early March
  date.setDate(Math.min(day, new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()));
  return date.toISOString();
}

/** People with an account have a UUID; members added by hand in the passport have "mbr-…". */
const hasAccount = memberId => /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(memberId || "");

// ─── Data Access & Persistence Layer ──────────────────────────────────────────
export async function loadProPassportDirectory(organisationId) {
  if (!organisationId) return { members: [], assignments: [], certs: [], cpd: [] };

  let apiUsers = [];
  let apiEnrolments = [];
  let apiCerts = [];

  try {
    const [usersRes, enrolmentsRes, certsRes] = await Promise.allSettled([
      apiClient.get("/workforce-members", { params: { organisation_id: organisationId, limit: 1000 } }),
      apiClient.get("/course-enrolments", { params: { organisation_id: organisationId } }),
      apiClient.get("/cpd-certificates", { params: { organisation_id: organisationId } }),
    ]);

    if (usersRes.status === "fulfilled") {
      apiUsers = usersRes.value.data?.data || usersRes.value.data || [];
    }
    if (enrolmentsRes.status === "fulfilled") {
      apiEnrolments = enrolmentsRes.value.data?.data || enrolmentsRes.value.data || [];
    }
    if (certsRes.status === "fulfilled") {
      apiCerts = certsRes.value.data?.data || certsRes.value.data || [];
    }
  } catch (err) {
    console.warn("API load failed, using local repository:", err);
  }

  // Load custom stored members, assignments, certs, cpd
  const storedMembers = getStorage(`${organisationId}_members`, []);
  const storedAssignments = getStorage(`${organisationId}_assignments`, []);
  const storedCerts = getStorage(`${organisationId}_certs`, []);
  const storedCpd = getStorage(`${organisationId}_cpd`, []);

  // Map API users to workforce members shape
  const mappedApiMembers = (Array.isArray(apiUsers) ? apiUsers : []).map((u, idx) => {
    const name = u.full_name || u.name || (u.email ? u.email.split("@")[0] : "Member");
    const role = (
      u.role_label ||
      u.role_type ||
      u.role?.name ||
      (typeof u.role === "string" ? u.role : "") ||
      u.user_roles?.map(r => r.role?.name || r.name).join(", ") ||
      "Foster Carer"
    );

    return {
      id: u.id,
      member_id: u.member_id || `AAF-MBR-${String(idx + 1).padStart(6, "0")}`,
      first_name: name.split(" ")[0] || name,
      last_name: name.split(" ").slice(1).join(" ") || "",
      full_name: name,
      email: u.email,
      phone: u.phone || "—",
      role_label: role.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase()),
      member_type: u.member_type || "foster_carer",
      employee_id: u.employee_id || `EMP-${(u.id || "").slice(0, 5).toUpperCase()}`,
      ssw_name: u.ssw_name || "—",
      team_location: u.team_location || u.location || "—",
      account_status: MEMBER_STATUS[u.status] || "active",
      start_date: u.created_at || u.startDate || new Date().toISOString().slice(0, 10),
      last_activity_date: u.last_login_at || u.updated_at || u.created_at,
    };
  });

  // Combine members avoiding duplicates by ID or email
  const memberMap = new Map();
  mappedApiMembers.forEach(m => memberMap.set(m.id, m));
  // The server's own record of a person wins over a copy kept in this browser
  storedMembers.forEach(m => memberMap.set(m.id, { ...m, ...(memberMap.get(m.id) || {}) }));

  const allMembers = Array.from(memberMap.values());

  // Map course enrolments to training assignments
  const mappedEnrolments = (Array.isArray(apiEnrolments) ? apiEnrolments : []).map(e => ({
    id: e.id,
    member_id: e.user_id,
    course_title: e.course?.title || "Accredited Training Course",
    category: e.course?.category || "Practice Skills",
    mandatory: true,
    progress_status: e.status === "COMPLETED" ? "completed" : "in_progress",
    assigned_date: e.enrolled_date || e.created_at,
    completed_date: e.status === "COMPLETED" ? e.completed_date || e.updated_at : null,
    expiry_date: courseExpiry(e),
    from_course: true,
    result: e.status === "COMPLETED" ? "Pass" : null,
    renewal_months: e.course?.expiry_months || 24,
  }));

  const allAssignments = [...mappedEnrolments, ...storedAssignments];

  // Map CPD Certificates
  const mappedCerts = (Array.isArray(apiCerts) ? apiCerts : []).map(c => ({
    id: c.id,
    member_id: c.user_id,
    title: c.title,
    provider: c.provider || "Accredited Training Provider",
    issue_date: c.issue_date || c.issued || c.created_at,
    expiry_date: c.expiry_date || c.expiry,
    category: c.category || "Safeguarding",
    level: c.level || "Level 2",
    cpd_hours: Number(c.cpd_hours) || 0,
    source: c.source || "aaf",
    verification_status: c.verification_status || (c.status === "EXPIRED" ? "expired" : c.verified === false ? "pending" : "verified"),
    file_uri: c.certificate_url || c.file_uri,
  }));

  const allCerts = [...mappedCerts, ...storedCerts];

  return {
    members: allMembers,
    assignments: allAssignments,
    certs: allCerts,
    cpd: storedCpd,
  };
}

export async function loadMemberPassport(organisationId, memberId) {
  const directory = await loadProPassportDirectory(organisationId);
  const member = directory.members.find(m => m.id === memberId || m.member_id === memberId);

  if (!member) {
    throw new Error("Member not found or access denied.");
  }

  const memberAssignments = directory.assignments.filter(a => a.member_id === member.id);
  const memberCerts = directory.certs.filter(c => c.member_id === member.id);
  const memberCpd = directory.cpd.filter(r => r.member_id === member.id);

  // History / Audit Logs
  const storedHistory = getStorage(`${organisationId}_history_${member.id}`, []);
  if (storedHistory.length === 0) {
    // Initialise baseline history event
    storedHistory.push({
      id: `hist-${Date.now()}`,
      created_date: member.start_date || new Date().toISOString(),
      event: `Member profile initialised (${member.member_id})`,
      event_type: "member_created",
      actor_name: "System",
      source: "Pro Passport",
      related_item: member.member_id,
    });
    setStorage(`${organisationId}_history_${member.id}`, storedHistory);
  }

  return {
    member,
    assignments: memberAssignments,
    certs: memberCerts,
    cpd: memberCpd,
    history: storedHistory,
  };
}

export async function logAuditEvent(organisationId, { memberId, event, eventType, actor, source = "Pro Passport", related }) {
  const history = getStorage(`${organisationId}_history_${memberId}`, []);
  const newEvent = {
    id: `hist-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
    created_date: new Date().toISOString(),
    event,
    event_type: eventType,
    actor_name: actor || "System",
    source,
    related_item: related,
  };
  history.unshift(newEvent);
  setStorage(`${organisationId}_history_${memberId}`, history);
  return newEvent;
}

export async function createMember(organisationId, formData, actor) {
  const existingMembers = getStorage(`${organisationId}_members`, []);
  const email = (formData.email || "").toLowerCase().trim();

  if (existingMembers.some(m => m.email?.toLowerCase() === email)) {
    throw new Error("A member with this email already exists in your organisation.");
  }

  const nextSeq = existingMembers.length + 10;
  const memberId = `AAF-MBR-${String(nextSeq).padStart(6, "0")}`;
  const newMemberId = `mbr-${Date.now()}`;

  const newMember = {
    id: newMemberId,
    member_id: memberId,
    first_name: formData.first_name,
    last_name: formData.last_name,
    full_name: `${formData.first_name} ${formData.last_name}`.trim(),
    email,
    phone: formData.phone || "—",
    role_label: formData.role_label,
    member_type: formData.member_type || "foster_carer",
    employee_id: formData.employee_id || `EMP-${memberId.slice(-4)}`,
    approval_date: formData.approval_date || "",
    ssw_name: formData.ssw_name || "",
    team_location: formData.team_location || "—",
    training_profile: formData.training_profile || "foster_carer_core",
    account_status: formData.account_status || "invited",
    start_date: formData.start_date || new Date().toISOString().slice(0, 10),
    last_activity_date: new Date().toISOString(),
  };

  existingMembers.unshift(newMember);
  setStorage(`${organisationId}_members`, existingMembers);

  // Log audit events
  await logAuditEvent(organisationId, {
    memberId: newMemberId,
    event: `Member account created (${memberId})`,
    eventType: "member_created",
    actor,
    related: memberId,
  });

  // Assign profile requirements
  const template = ROLE_TEMPLATES[formData.training_profile];
  if (template?.requirements?.length) {
    await assignTraining(organisationId, newMemberId, template.requirements, actor);
  }

  // Add initial certificates
  if (Array.isArray(formData.certificates)) {
    for (const c of formData.certificates) {
      if (c.title) await addCertificate(organisationId, newMemberId, c, actor);
    }
  }

  // Add initial CPD
  if (Array.isArray(formData.cpd)) {
    for (const r of formData.cpd) {
      if (r.title) await addCPDRecord(organisationId, newMemberId, r, actor);
    }
  }

  await logAuditEvent(organisationId, {
    memberId: newMemberId,
    event: "Pro Passport created",
    eventType: "passport_created",
    actor,
    related: memberId,
  });

  return newMember;
}

export async function updateMember(organisationId, member, updates, actor) {
  const members = getStorage(`${organisationId}_members`, []);
  const idx = members.findIndex(m => m.id === member.id);
  const updated = {
    ...member,
    ...updates,
    full_name: `${updates.first_name || member.first_name} ${updates.last_name || member.last_name}`.trim(),
  };

  if (idx !== -1) {
    members[idx] = updated;
    setStorage(`${organisationId}_members`, members);
  }

  await logAuditEvent(organisationId, {
    memberId: member.id,
    event: "Member profile edited",
    eventType: "profile_edited",
    actor,
  });

  return updated;
}

export async function updateMemberStatus(organisationId, member, newStatus, actor) {
  if (hasAccount(member.id)) {
    const status = Object.keys(MEMBER_STATUS).find(key => MEMBER_STATUS[key] === newStatus);
    await apiClient.patch(`/users/${member.id}/status`, { status });
  }
  const members = getStorage(`${organisationId}_members`, []);
  const idx = members.findIndex(m => m.id === member.id);
  if (idx !== -1) {
    members[idx].account_status = newStatus;
    setStorage(`${organisationId}_members`, members);
  }

  await logAuditEvent(organisationId, {
    memberId: member.id,
    event: `Account status changed to ${newStatus}`,
    eventType: "status_changed",
    actor,
  });
}

export async function assignTraining(organisationId, memberId, requirements = [], actor) {
  const assignments = getStorage(`${organisationId}_assignments`, []);
  const today = new Date().toISOString().slice(0, 10);

  const newItems = requirements.map(req => {
    const due = new Date();
    due.setMonth(due.getMonth() + (req.renewalMonths || 24));
    return {
      id: `asg-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      member_id: memberId,
      course_title: req.title,
      category: req.category || "Safeguarding",
      mandatory: req.mandatory ?? true,
      renewal_months: req.renewalMonths || 24,
      assigned_date: today,
      due_date: req.dueDate || due.toISOString().slice(0, 10),
      progress_status: "in_progress",
    };
  });

  assignments.push(...newItems);
  setStorage(`${organisationId}_assignments`, assignments);

  await logAuditEvent(organisationId, {
    memberId,
    event: `${newItems.length} training item(s) assigned: ${newItems.map(i => i.course_title).join(", ")}`,
    eventType: "training_assigned",
    actor,
  });

  return newItems;
}

export async function markTrainingComplete(organisationId, assignment, actor) {
  const assignments = getStorage(`${organisationId}_assignments`, []);
  const today = new Date().toISOString().slice(0, 10);
  const expiryDate = new Date();
  expiryDate.setMonth(expiryDate.getMonth() + (assignment.renewal_months || 24));

  const idx = assignments.findIndex(a => a.id === assignment.id);
  if (idx !== -1) {
    assignments[idx].progress_status = "completed";
    assignments[idx].completed_date = today;
    assignments[idx].expiry_date = expiryDate.toISOString().slice(0, 10);
    assignments[idx].result = "Pass";
    setStorage(`${organisationId}_assignments`, assignments);
  }

  await logAuditEvent(organisationId, {
    memberId: assignment.member_id,
    event: `Training marked complete: ${assignment.course_title}`,
    eventType: "training_completed",
    actor,
    related: assignment.course_title,
  });
}

export async function addCertificate(organisationId, memberId, certData, actor) {
  if (hasAccount(memberId)) {
    await apiClient.post("/cpd-certificates", {
      user_id: memberId,
      title: certData.title,
      provider: certData.provider || "External Provider",
      category: certData.category || "Safeguarding",
      issue_date: certData.issue_date,
      expiry_date: certData.expiry_date || null,
      cpd_hours: Number(certData.cpd_hours) || 0,
      certificate_url: certData.file_uri || null,
      verified: certData.verification_status === "verified",
    });
    await logAuditEvent(organisationId, {
      memberId,
      event: `Certificate added: ${certData.title}`,
      eventType: "certificate_added",
      actor,
      related: certData.title,
    });
    return;
  }

  const certs = getStorage(`${organisationId}_certs`, []);
  const newCert = {
    id: `cert-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
    member_id: memberId,
    title: certData.title,
    provider: certData.provider || "External Provider",
    issue_date: certData.issue_date,
    expiry_date: certData.expiry_date || null,
    category: certData.category || "Safeguarding",
    level: certData.level || "Level 2",
    cpd_hours: Number(certData.cpd_hours) || 0,
    source: certData.source || "external",
    verification_status: certData.verification_status || "pending",
    file_uri: certData.file_uri || null,
  };

  certs.push(newCert);
  setStorage(`${organisationId}_certs`, certs);

  await logAuditEvent(organisationId, {
    memberId,
    event: `${newCert.source === "aaf" ? "AAF CareConnect" : "External"} certificate added: ${newCert.title}`,
    eventType: "certificate_added",
    actor,
    related: newCert.title,
  });

  return newCert;
}

export async function addCPDRecord(organisationId, memberId, cpdData, actor) {
  const cpd = getStorage(`${organisationId}_cpd`, []);
  const newRecord = {
    id: `cpd-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
    member_id: memberId,
    title: cpdData.title,
    activity_date: cpdData.activity_date,
    hours: Number(cpdData.hours) || 0,
    source: cpdData.source || "organisation",
    evidence_uri: cpdData.evidence_uri || null,
    status: "approved",
  };

  cpd.push(newRecord);
  setStorage(`${organisationId}_cpd`, cpd);

  await logAuditEvent(organisationId, {
    memberId,
    event: `CPD record added: ${newRecord.title} (${newRecord.hours}h)`,
    eventType: "cpd_added",
    actor,
    related: newRecord.title,
  });

  return newRecord;
}

export async function sendTrainingReminder(organisationId, member, itemTitle, actor) {
  if (!hasAccount(member.id)) throw new Error("This member has no account on the platform yet, so no reminder can be sent.");
  await apiClient.post("/compliance/remind", {
    userId: member.id,
    message: `A reminder about your training: ${itemTitle}. Please sign in to complete or renew it.`,
  });
  await logAuditEvent(organisationId, {
    memberId: member.id,
    event: `Reminder sent: ${itemTitle}`,
    eventType: "reminder_sent",
    actor,
    related: itemTitle,
  });
}

// ─── CSV Import & Export Utilities ────────────────────────────────────────────
export function exportMembersCsv(rows = []) {
  const headers = [
    "Member ID",
    "Name",
    "Email",
    "Role",
    "Compliance %",
    "CPD Hours",
    "Certificates",
    "Professional Level",
    "Account Status",
    "Compliance Status",
  ];

  const escapeCol = val => `"${String(val ?? "").replace(/"/g, '""')}"`;
  const lines = rows.map(r =>
    [
      r.member.member_id,
      r.member.full_name,
      r.member.email,
      r.member.role_label,
      r.score,
      r.cpdHours,
      r.certCount,
      r.level.name,
      r.member.account_status,
      r.complianceStatus,
    ]
      .map(escapeCol)
      .join(",")
  );

  const csvContent = [headers.join(","), ...lines].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `pro-passport-members-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
}

export function parseCsvText(text) {
  const lines = text.split(/\r?\n/).filter(line => line.trim());
  if (!lines.length) return [];

  const parseLine = line =>
    line
      .match(/("([^"]|"")*"|[^,]*)(,|$)/g)
      .slice(0, -1)
      .map(cell => cell.replace(/,$/, "").replace(/^"|"$/g, "").replace(/""/g, '"').trim());

  const headers = parseLine(lines[0]).map(h => h.toLowerCase().replace(/[^a-z]/g, ""));
  return lines.slice(1).map(line => {
    const cells = parseLine(line);
    return Object.fromEntries(headers.map((h, idx) => [h, cells[idx] || ""]));
  });
}

export function validateCsvRows(parsedRows, existingEmails = new Set()) {
  const seenEmails = new Set();
  return parsedRows.map(row => {
    const role = ROLE_OPTIONS.find(r => r.toLowerCase() === (row.role || "").toLowerCase()) || row.role || "Foster Carer";
    const email = (row.email || "").toLowerCase().trim();

    const data = {
      first_name: row.firstname || row.first_name || "",
      last_name: row.lastname || row.last_name || "",
      email,
      phone: row.mobile || row.phone || "",
      role_label: role,
      start_date: /^\d{4}-\d{2}-\d{2}$/.test(row.startdate || row.start_date) ? (row.startdate || row.start_date) : "",
      team_location: row.teamlocation || row.team || row.location || "",
      member_type: role === "Foster Carer" ? "foster_carer" : role === "Learner" ? "learner" : "staff",
      training_profile: role === "Foster Carer" ? "foster_carer_core" : role === "Learner" ? "learner_basic" : "staff_core",
    };

    const errors = [];
    if (!data.first_name) errors.push("First name missing");
    if (!data.last_name) errors.push("Last name missing");
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      errors.push("Invalid email");
    } else if (existingEmails.has(email)) {
      errors.push("Already a member");
    } else if (seenEmails.has(email)) {
      errors.push("Duplicate in file");
    }

    if (!data.role_label) errors.push("Role missing");
    seenEmails.add(email);

    return { data, errors };
  });
}

// ─── PDF Passport Exporter ────────────────────────────────────────────────────
export async function downloadPassportPdf(profile) {
  try {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ unit: "mm", format: "a4" });

    // Outer Navy Frame
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 210, 297, "F");

    // Header Banner
    doc.setFillColor(37, 99, 235);
    doc.roundedRect(15, 15, 180, 42, 4, 4, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text("AAF CareConnect™ — Professional Passport", 105, 30, { align: "center" });
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`${profile.id}  ·  Generated ${new Date().toLocaleDateString("en-GB")}`, 105, 42, { align: "center" });

    // Profile Card
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(15, 64, 180, 60, 4, 4, "F");

    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text(profile.name, 25, 80);

    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(71, 85, 105);
    doc.text(`${profile.role}  ·  ${profile.organisation}`, 25, 90);

    doc.setTextColor(37, 99, 235);
    doc.setFont("helvetica", "bold");
    doc.text(`Level: ${profile.level}`, 25, 100);

    doc.setTextColor(100, 116, 139);
    doc.setFont("helvetica", "normal");
    doc.text(`CPD Hours: ${profile.cpdHours}h   |   Compliance Rating: ${profile.complianceScore}%`, 25, 110);
    doc.text(`Email: ${profile.email || "Registered on AAF CareConnect"}`, 25, 118);

    // Verification Notice
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(15, 132, 180, 40, 4, 4, "F");
    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("Verification & Compliance Notice", 25, 144);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text("This Professional Passport represents continuous, verified professional development", 25, 153);
    doc.text("and statutory compliance maintained within the AAF CareConnect framework.", 25, 160);
    doc.text(`Digital Verification ID: ${profile.id}`, 25, 167);

    doc.save(`Professional_Passport_${profile.name.replace(/\s+/g, "_")}.pdf`);
  } catch (err) {
    console.error("PDF export failed:", err);
  }
}

