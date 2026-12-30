import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Plus, Trash2 } from "lucide-react";
import { apiClient } from "@/api/apiClient";
import Modal, { ConfirmDialog, dialogButton } from "@/components/ui/Modal";
import { toast } from "@/components/ui/use-toast";
import { refreshCourseData } from "@/lib/courseAccess";
import { errorText } from "@/lib/errorText";
import { formatDate } from "@/lib/training";

const STATUS = {
  ENROLLED: ["Not started", "bg-slate-100 text-slate-700"],
  IN_PROGRESS: ["In progress", "bg-blue-100 text-blue-800"],
  COMPLETED: ["Completed", "bg-emerald-100 text-emerald-800"],
  FAILED: ["Quiz not passed", "bg-amber-100 text-amber-900"],
};

/** A staff member's courses. `orgId` is set when a super admin looks at another organisation. */
export default function AssignedCoursesTab({ staffId, orgId }) {
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(null);
  const orgParam = orgId ? { organization_id: orgId } : {};

  const enrolments = useQuery({
    queryKey: ["course-enrolments", staffId, orgId || "current"],
    queryFn: () => apiClient.get("/course-enrolments", { params: { user_id: staffId, ...orgParam } }).then((res) => res.data.data || []),
    refetchOnWindowFocus: true,
  });
  const courses = useQuery({
    queryKey: ["courses", orgId || "current"],
    queryFn: () => apiClient.get("/courses", { params: orgParam }).then((res) => res.data.data || []),
    enabled: adding,
  });

  const assign = useMutation({
    mutationFn: (courseId) => apiClient.post("/course-enrolments", { user_id: staffId, course_id: courseId, ...orgParam }, { params: orgParam }),
    onSuccess: () => {
      toast({ title: "Course assigned" });
      refreshCourseData(queryClient);
    },
    onError: (err) => toast({ title: "Course not assigned", description: errorText(err), variant: "destructive" }),
  });
  const unassign = useMutation({
    mutationFn: (id) => apiClient.delete(`/course-enrolments/${id}`, { params: orgParam }),
    onSuccess: () => {
      toast({ title: "Course removed" });
      setRemoving(null);
      refreshCourseData(queryClient);
    },
    onError: (err) => toast({ title: "Course not removed", description: errorText(err), variant: "destructive" }),
  });

  const list = enrolments.data || [];
  const available = (courses.data || []).filter((c) => c.status === "PUBLISHED" && !c.is_template && !list.some((e) => e.course_id === c.id));

  return (
    <div className="p-4 sm:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-slate-900">Assigned courses</h2>
        <button type="button" onClick={() => setAdding(true)} className={dialogButton.primary}>
          <Plus size={16} /> Assign course
        </button>
      </div>

      {enrolments.isPending ? (
        <div className="space-y-2" role="status" aria-label="Loading courses">
          {[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-xl bg-slate-100" />)}
        </div>
      ) : enrolments.isError ? (
        <p className="py-12 text-center text-sm text-red-700">Courses could not be loaded. Please refresh the page.</p>
      ) : list.length === 0 ? (
        <div className="rounded-xl bg-slate-50 py-12 text-center">
          <BookOpen className="mx-auto mb-3 h-10 w-10 text-slate-400" />
          <p className="font-semibold text-slate-900">No courses yet</p>
          <p className="mt-1 text-sm text-slate-600">Assign a course and it appears in their My Learning page.</p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200">
          {list.map((e) => {
            const [label, tone] = STATUS[e.status] || STATUS.ENROLLED;
            return (
              <li key={e.id} className="flex items-center gap-4 p-4">
                <span className="hidden h-12 w-16 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg bg-blue-100 text-blue-700 sm:flex">
                  {e.course?.thumbnail_url ? <img src={e.course.thumbnail_url} alt="" className="h-full w-full object-cover" /> : <BookOpen size={20} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-slate-900">{e.course?.title || "Course"}</span>
                  <span className="block text-sm text-slate-600">Assigned {formatDate(e.enrolled_date)}, {e.progress_percent}% done</span>
                </span>
                <span className={`flex-shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{label}</span>
                <button type="button" onClick={() => setRemoving(e)} aria-label={`Remove ${e.course?.title || "course"}`} className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700">
                  <Trash2 size={16} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {adding && (
        <Modal title="Assign a course" onClose={() => setAdding(false)} busy={assign.isPending}>
          {courses.isPending ? (
            <div className="h-24 animate-pulse rounded-xl bg-slate-100" role="status" aria-label="Loading courses" />
          ) : courses.isError ? (
            <p className="py-8 text-center text-sm text-red-700">Courses could not be loaded. Please close this and try again.</p>
          ) : available.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-600">There are no more courses to assign.</p>
          ) : (
            <ul className="divide-y divide-slate-200">
              {available.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-3">
                  <span className="min-w-0 truncate text-sm font-semibold text-slate-900">{c.title}</span>
                  <button type="button" disabled={assign.isPending} onClick={() => assign.mutate(c.id)} className={dialogButton.plain}>Assign</button>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}
      {removing && (
        <ConfirmDialog
          title={`Remove "${removing.course?.title || "this course"}"?`}
          confirmLabel="Remove course"
          busy={unassign.isPending}
          onClose={() => setRemoving(null)}
          onConfirm={() => unassign.mutate(removing.id)}
        >
          <p>{removing.status === "ENROLLED" ? "It has not been started, so nothing will be lost." : "Their progress and result in this course will be deleted and cannot be brought back."}</p>
        </ConfirmDialog>
      )}
    </div>
  );
}
