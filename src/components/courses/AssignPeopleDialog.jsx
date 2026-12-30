import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2, Search } from "lucide-react";
import { apiClient } from "@/api/apiClient";
import Dialog, { ConfirmDialog, dialogButton } from "@/components/ui/Modal";
import { toast } from "@/components/ui/use-toast";
import { useAuth } from "@/lib/AuthContext";
import { errorText } from "@/lib/errorText";
import { plural } from "@/lib/training";
import { refreshCourseData } from "@/lib/courseAccess";

const STATUS = {
  ENROLLED: ["Not started", "bg-slate-100 text-slate-700"],
  IN_PROGRESS: ["In progress", "bg-blue-100 text-blue-800"],
  COMPLETED: ["Completed", "bg-emerald-100 text-emerald-800"],
  FAILED: ["Quiz not passed", "bg-amber-100 text-amber-900"],
};

const LEARNER_ROLES = ["learner", "foster_carer", "carer", "user"];
const isLearner = (person) =>
  (person.user_roles || []).every((ur) => LEARNER_ROLES.includes((ur.role?.name || "user").trim().toLowerCase().replace(/[\s-]+/g, "_")));
const roleName = (person) => {
  const name = person.user_roles?.[0]?.role?.name?.replace(/_/g, " ") || "learner";
  return name.charAt(0).toUpperCase() + name.slice(1);
};

/** Give one course to learners and staff, or take it away from them. */
export default function AssignPeopleDialog({ course, orgId, onClose }) {
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canSeeStaff = hasPermission("users", "read");
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("all");
  const [selected, setSelected] = useState([]);
  const [removing, setRemoving] = useState(null);
  const orgParam = orgId ? { organization_id: orgId } : {};

  const people = useQuery({
    queryKey: ["users", { orgId, role: canSeeStaff ? "all" : "learner" }],
    queryFn: () =>
      apiClient
        .get("/users", { params: { limit: 1000, status: "ACTIVE", ...(canSeeStaff ? {} : { role: "learner" }), ...orgParam } })
        .then((res) => res.data.data || []),
  });
  const enrolments = useQuery({
    queryKey: ["course-enrolments", "by-course", course.id, orgId || "current"],
    queryFn: () => apiClient.get("/course-enrolments", { params: { course_id: course.id, ...orgParam } }).then((res) => res.data.data || []),
  });

  const byUser = useMemo(() => new Map((enrolments.data || []).map((e) => [e.user_id, e])), [enrolments.data]);
  const query = search.trim().toLowerCase();
  const shown = (people.data || []).filter(
    (p) =>
      (group === "all" || (group === "learners") === isLearner(p)) &&
      `${p.full_name || ""} ${p.email || ""}`.toLowerCase().includes(query)
  );
  const free = shown.filter((p) => !byUser.has(p.id)).map((p) => p.id);
  const allSelected = free.length > 0 && free.every((id) => selected.includes(id));

  const assign = useMutation({
    mutationFn: () =>
      apiClient.post("/course-enrolments/bulk", { course_id: course.id, user_ids: selected, ...orgParam }, { params: orgParam }).then((res) => res.data.data),
    onSuccess: ({ assigned }) => {
      toast({ title: "Course assigned", description: `"${course.title}" is now assigned to ${plural(assigned, "more person", "more people")}.` });
      setSelected([]);
      refreshCourseData(queryClient);
    },
    onError: (err) => toast({ title: "Course not assigned", description: errorText(err), variant: "destructive" }),
  });

  const unassign = useMutation({
    mutationFn: (enrolment) => apiClient.delete(`/course-enrolments/${enrolment.id}`, { params: orgParam }),
    onSuccess: () => {
      toast({ title: "Course removed", description: `${removing.person.full_name || removing.person.email} no longer has this course.` });
      setRemoving(null);
      refreshCourseData(queryClient);
    },
    onError: (err) => toast({ title: "Course not removed", description: errorText(err), variant: "destructive" }),
  });

  if (removing) {
    const { person, enrolment } = removing;
    return (
      <ConfirmDialog
        title={`Remove this course from ${person.full_name || person.email}?`}
        confirmLabel="Remove course"
        busy={unassign.isPending}
        onClose={() => setRemoving(null)}
        onConfirm={() => unassign.mutate(enrolment)}
      >
        {enrolment.status === "ENROLLED" ? (
          <p>They have not started "{course.title}", so nothing will be lost.</p>
        ) : (
          <p>
            Their {enrolment.status === "COMPLETED" ? "completed result" : "progress"} in "{course.title}" will be deleted and cannot be brought back.
            {enrolment.status === "COMPLETED" && " A certificate already saved on their record stays there."}
          </p>
        )}
      </ConfirmDialog>
    );
  }

  const loading = people.isPending || enrolments.isPending;
  const failed = people.isError || enrolments.isError;

  return (
    <Dialog
      wide
      title="Assign to people"
      subtitle={course.title}
      onClose={onClose}
      busy={assign.isPending}
      footer={
        <>
          <span className="mr-auto text-sm text-slate-600">{selected.length ? `${selected.length} selected` : `${byUser.size} already assigned`}</span>
          <button type="button" onClick={onClose} className={dialogButton.plain}>Close</button>
          <button type="button" onClick={() => assign.mutate()} disabled={!selected.length || assign.isPending} className={dialogButton.primary}>
            {assign.isPending && <Loader2 size={15} className="animate-spin" />} Assign course
          </button>
        </>
      }
    >
      <div className="sticky top-0 z-10 space-y-3 bg-white pb-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            aria-label="Search people"
            placeholder="Search by name or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-500 sm:text-sm"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canSeeStaff &&
            [["all", "Everyone"], ["learners", "Learners"], ["staff", "Staff"]].map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={group === key}
                onClick={() => setGroup(key)}
                className={`h-9 rounded-full px-4 text-sm font-semibold transition-colors ${group === key ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}
              >
                {label}
              </button>
            ))}
          {free.length > 0 && (
            <button
              type="button"
              onClick={() => setSelected((prev) => (allSelected ? prev.filter((id) => !free.includes(id)) : [...new Set([...prev, ...free])]))}
              className="ml-auto h-9 rounded-lg px-2 text-sm font-semibold text-blue-700 hover:underline"
            >
              {allSelected ? "Clear selection" : `Select all ${free.length}`}
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="space-y-2" role="status" aria-label="Loading people">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-100" />)}
        </div>
      ) : failed ? (
        <p className="py-10 text-center text-sm text-red-700">People could not be loaded. Please close this and try again.</p>
      ) : shown.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-600">{people.data.length ? "Nobody matches your search." : "This organisation has no active people yet."}</p>
      ) : (
        <ul className="space-y-1.5">
          {shown.map((person) => {
            const enrolment = byUser.get(person.id);
            const [label, tone] = STATUS[enrolment?.status] || [];
            const details = (
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-slate-900">{person.full_name || person.email}</span>
                <span className="block truncate text-sm text-slate-600">{roleName(person)}, {person.email}</span>
              </span>
            );
            return (
              <li key={person.id}>
                {enrolment ? (
                  <div className="flex min-h-[56px] items-center gap-3 rounded-xl bg-slate-50 px-3 py-2">
                    <CheckCircle2 size={18} className="flex-shrink-0 text-emerald-600" />
                    {details}
                    <span className={`hidden flex-shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold sm:block ${tone}`}>{label}</span>
                    <button type="button" onClick={() => setRemoving({ person, enrolment })} aria-label={`Remove the course from ${person.full_name || person.email}`} className="h-9 flex-shrink-0 rounded-lg px-2 text-sm font-semibold text-red-700 hover:bg-red-50">
                      Remove
                    </button>
                  </div>
                ) : (
                  <label className={`flex min-h-[56px] cursor-pointer items-center gap-3 rounded-xl px-3 py-2 transition-colors ${selected.includes(person.id) ? "bg-blue-50" : "hover:bg-slate-50"}`}>
                    <input
                      type="checkbox"
                      checked={selected.includes(person.id)}
                      onChange={() => setSelected((prev) => (prev.includes(person.id) ? prev.filter((id) => id !== person.id) : [...prev, person.id]))}
                      className="h-[18px] w-[18px] flex-shrink-0 rounded border-slate-400 accent-blue-600"
                    />
                    {details}
                  </label>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Dialog>
  );
}
