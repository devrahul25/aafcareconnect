/** Words, colours and explanations shared by every dashboard and report. */

export const COURSE_STATES = {
  current: { label: "Completed and in date", short: "In date", color: "#059669", badge: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  in_progress: { label: "In progress", short: "In progress", color: "#2563eb", badge: "bg-blue-50 text-blue-800 border-blue-200" },
  not_started: { label: "Not started", short: "Not started", color: "#94a3b8", badge: "bg-slate-100 text-slate-700 border-slate-200" },
  failed: { label: "Quiz not passed yet", short: "Quiz not passed", color: "#d97706", badge: "bg-amber-50 text-amber-900 border-amber-200" },
  expired: { label: "Certificate expired", short: "Expired", color: "#dc2626", badge: "bg-red-50 text-red-800 border-red-200" },
};

export const PERSON_STATUSES = {
  high_risk: { label: "High risk", badge: "bg-red-50 text-red-800 border-red-200" },
  attention: { label: "Needs attention", badge: "bg-amber-50 text-amber-900 border-amber-200" },
  compliant: { label: "Compliant", badge: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  no_courses: { label: "No courses", badge: "bg-slate-100 text-slate-700 border-slate-200" },
};

export const CERTIFICATE_STATUSES = {
  expired: { label: "Expired", badge: "bg-red-50 text-red-800 border-red-200" },
  expiring: { label: "Expires within 90 days", badge: "bg-amber-50 text-amber-900 border-amber-200" },
  valid: { label: "In date", badge: "bg-emerald-50 text-emerald-800 border-emerald-200" },
};

export const HINTS = {
  compliance: "Courses completed with an in-date certificate, out of all the courses assigned. When a certificate expires, the course stops counting until it is renewed.",
  highRisk: "People with an expired certificate, or with fewer than 75% of their courses completed and in date.",
  compliant: "People who have completed every course assigned to them, with no expired certificates.",
  expiring: "Certificates that run out in the next 90 days. Remind people early so there is no gap.",
  expired: "Certificates that have already run out. The person can open the course again to renew it.",
  cpd: "Hours recorded on certificates, plus completed courses that do not issue a certificate.",
  completions: "Courses completed since the first day of this month.",
  failed: "People whose latest quiz attempt was below the pass mark. They can try again as often as they need.",
  score: "The average final quiz score across completed courses.",
};

const DATE = { day: "numeric", month: "short", year: "numeric" };

export const formatDate = (value) => (value ? new Date(value).toLocaleDateString("en-GB", DATE) : "—");

export const formatDateTime = (value) =>
  value ? new Date(value).toLocaleString("en-GB", { ...DATE, hour: "2-digit", minute: "2-digit" }) : "—";

export const formatPercent = (value) => (value === null || value === undefined ? "—" : `${value}%`);

/** Text colour for a compliance figure; grey when there is nothing to measure yet. */
export function scoreText(value) {
  if (value === null || value === undefined) return "text-slate-500";
  if (value >= 90) return "text-emerald-700";
  return value >= 75 ? "text-amber-700" : "text-red-700";
}

export const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

export function timeAgo(value) {
  if (!value) return "Never";
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${plural(hours, "hour")} ago`;
  const days = Math.round(hours / 24);
  return days < 31 ? `${plural(days, "day")} ago` : formatDate(value);
}

/** "in 12 days", "today" or "34 days ago" */
export function daysLeftText(days) {
  if (days === null || days === undefined) return "No expiry date";
  if (days > 0) return `in ${plural(days, "day")}`;
  return days === 0 ? "today" : `${plural(-days, "day")} ago`;
}
