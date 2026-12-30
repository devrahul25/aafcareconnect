import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Loader2, Plus, Search, Users } from "lucide-react";
import { apiClient } from "@/api/apiClient";
import PageHeader from "@/components/ui/PageHeader";
import Dialog, { ConfirmDialog, dialogButton } from "@/components/ui/Modal";
import AssignPeopleDialog from "@/components/courses/AssignPeopleDialog";
import { toast } from "@/components/ui/use-toast";
import { useAuth } from "@/lib/AuthContext";
import { refreshCourseData, useCourseAccess } from "@/lib/courseAccess";
import { errorText } from "@/lib/errorText";
import { formatDate, plural } from "@/lib/training";

const words = (text) => (text ? text.charAt(0) + text.slice(1).toLowerCase().replace(/_/g, " ") : "");

/** Super admin: choose which published courses this organisation may use. */
function AddCoursesDialog({ orgId, access, onClose }) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState([]);
  const available = (access.data || []).filter((c) => !c.assigned);
  const shown = available.filter((c) => `${c.title} ${c.category}`.toLowerCase().includes(search.trim().toLowerCase()));

  const add = useMutation({
    mutationFn: () => apiClient.post(`/organizations/${orgId}/courses`, { template_ids: selected }),
    onSuccess: () => {
      toast({ title: `${plural(selected.length, "course")} added`, description: "You can assign them to people now." });
      refreshCourseData(queryClient);
      onClose();
    },
    onError: (err) => {
      toast({ title: "Courses not added", description: errorText(err), variant: "destructive" });
      refreshCourseData(queryClient);
    },
  });

  return (
    <Dialog
      wide
      title="Add courses"
      subtitle="Only published courses are listed. The organisation can then assign them to its own people."
      onClose={onClose}
      busy={add.isPending}
      footer={
        <>
          <span className="mr-auto text-sm text-slate-600">{selected.length} selected</span>
          <button type="button" onClick={onClose} disabled={add.isPending} className={dialogButton.plain}>Cancel</button>
          <button type="button" onClick={() => add.mutate()} disabled={!selected.length || add.isPending} className={dialogButton.primary}>
            {add.isPending && <Loader2 size={15} className="animate-spin" />} Add courses
          </button>
        </>
      }
    >
      {access.isPending ? (
        <div className="space-y-2" role="status" aria-label="Loading courses">
          {[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-100" />)}
        </div>
      ) : access.isError ? (
        <p className="py-10 text-center text-sm text-red-700">Courses could not be loaded. Please close this and try again.</p>
      ) : available.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-600">This organisation already has every published course. Publish more in the Course Library to add them here.</p>
      ) : (
        <>
          <input
            type="search"
            aria-label="Search courses"
            placeholder="Search by title or training area"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="mb-3 h-11 w-full rounded-xl border border-slate-300 px-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-500 sm:text-sm"
          />
          <ul className="space-y-1.5">
            {shown.map((c) => (
              <li key={c.id}>
                <label className={`flex min-h-[56px] cursor-pointer items-center gap-3 rounded-xl px-3 py-2 transition-colors ${selected.includes(c.id) ? "bg-blue-50" : "hover:bg-slate-50"}`}>
                  <input
                    type="checkbox"
                    checked={selected.includes(c.id)}
                    onChange={() => setSelected((prev) => (prev.includes(c.id) ? prev.filter((id) => id !== c.id) : [...prev, c.id]))}
                    className="h-[18px] w-[18px] flex-shrink-0 accent-blue-600"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-900">{c.title}</span>
                    <span className="block text-sm text-slate-600">
                      {c.category}
                      {c.people > 0 && `. Used before: ${plural(c.people, "person's record", "people's records")} will come back`}
                    </span>
                  </span>
                </label>
              </li>
            ))}
            {shown.length === 0 && <li className="py-8 text-center text-sm text-slate-600">No courses match your search.</li>}
          </ul>
        </>
      )}
    </Dialog>
  );
}

/** An organisation's courses. In a super admin's workspace courses can also be added and removed. */
export default function OACourses({ orgId }) {
  const queryClient = useQueryClient();
  const { hasRole, hasPermission } = useAuth();
  const isSuperAdmin = hasRole("super_admin");
  const canManage = isSuperAdmin && Boolean(orgId);
  const canAssign = hasPermission("courses", "create") || hasPermission("courses", "delete") || hasPermission("learners", "update");
  const [search, setSearch] = useState("");
  const [assigning, setAssigning] = useState(null);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(null);

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["courses", orgId || "current"],
    queryFn: () => apiClient.get("/courses", { params: orgId ? { organization_id: orgId } : {} }).then((res) => res.data.data || []),
    refetchOnWindowFocus: true,
  });
  const access = useCourseAccess(orgId, canManage);

  const remove = useMutation({
    mutationFn: (course) => apiClient.post(`/organizations/${orgId}/courses/remove`, { template_ids: [course.parent_template_id] }),
    onSuccess: () => {
      toast({ title: "Course removed", description: `This organisation can no longer use "${removing.title}".` });
      setRemoving(null);
      refreshCourseData(queryClient);
    },
    onError: (err) => toast({ title: "Course not removed", description: errorText(err), variant: "destructive" }),
  });

  const courses = (data || []).filter((c) => !c.is_template && c.status !== "ARCHIVED");
  const query = search.trim().toLowerCase();
  const shown = courses.filter((c) => `${c.title} ${c.category}`.toLowerCase().includes(query));
  const people = removing?._count?.enrolments ?? 0;

  return (
    <div className="p-4 sm:p-6 space-y-6 animate-fade-in max-w-[1440px] mx-auto">
      <PageHeader
        title="Courses"
        subtitle={canManage ? "Choose which courses this organisation can use, then assign them to its people" : "Courses your organisation can use. Assign them to your learners and staff."}
        actions={
          canManage && (
            <button type="button" onClick={() => setAdding(true)} className={dialogButton.primary}>
              <Plus size={16} /> Add courses
            </button>
          )
        }
      />

      {isPending ? (
        <div className="space-y-2" role="status" aria-label="Loading courses">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-white" />)}
        </div>
      ) : isError ? (
        <div className="card p-10 text-center">
          <p className="text-sm text-slate-700">Courses could not be loaded.</p>
          <button type="button" onClick={() => refetch()} className={`${dialogButton.plain} mt-4`}>Try again</button>
        </div>
      ) : courses.length === 0 ? (
        <div className="card flex flex-col items-center p-12 text-center">
          <BookOpen className="mb-3 h-10 w-10 text-slate-400" />
          <p className="font-semibold text-slate-900">No courses yet</p>
          <p className="mt-1 max-w-sm text-sm text-slate-600">
            {canManage ? "Add published courses so this organisation can assign them to its people." : "Courses appear here once AAF CareConnect adds them to your organisation."}
          </p>
        </div>
      ) : (
        <div className="card overflow-hidden p-0">
          <div className="border-b border-slate-200 p-4">
            <div className="relative max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="search"
                aria-label="Search courses"
                placeholder="Search by title or training area"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-500 sm:text-sm"
              />
            </div>
          </div>
          <ul className="divide-y divide-slate-200">
            {shown.map((course) => (
              <li key={course.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:px-6">
                <span className="flex min-w-0 flex-1 items-center gap-4">
                  <span className="flex h-14 w-20 flex-shrink-0 items-center justify-center overflow-hidden rounded-xl bg-blue-100 text-blue-700">
                    {course.thumbnail_url ? <img src={course.thumbnail_url} alt="" loading="lazy" className="h-full w-full object-cover" /> : <BookOpen size={22} />}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold text-slate-900">{course.title}</span>
                    <span className="mt-0.5 block text-sm text-slate-600">{course.category || "General"}, {words(course.level)} level. Added {formatDate(course.created_at)}</span>
                  </span>
                </span>
                <span className="flex-shrink-0 text-sm text-slate-700 sm:w-36">
                  {course._count?.enrolments ? `${plural(course._count.enrolments, "person", "people")} assigned` : "Nobody assigned yet"}
                </span>
                <span className="flex flex-shrink-0 gap-2">
                  {canAssign && course.status === "PUBLISHED" && (
                    <button type="button" onClick={() => setAssigning(course)} className={dialogButton.plain}>
                      <Users size={15} /> Assign to people
                    </button>
                  )}
                  {canManage && course.parent_template_id && (
                    <button type="button" onClick={() => setRemoving(course)} aria-label={`Remove ${course.title}`} className="h-10 rounded-xl px-3 text-sm font-semibold text-red-700 hover:bg-red-50">
                      Remove
                    </button>
                  )}
                </span>
              </li>
            ))}
            {shown.length === 0 && <li className="p-10 text-center text-sm text-slate-600">No courses match your search.</li>}
          </ul>
        </div>
      )}

      {assigning && <AssignPeopleDialog course={assigning} orgId={orgId} onClose={() => setAssigning(null)} />}
      {adding && <AddCoursesDialog orgId={orgId} access={access} onClose={() => setAdding(false)} />}
      {removing && (
        <ConfirmDialog
          title={`Remove "${removing.title}"?`}
          confirmLabel="Remove course"
          busy={remove.isPending}
          onClose={() => setRemoving(null)}
          onConfirm={() => remove.mutate(removing)}
        >
          {people > 0 ? (
            <p>{plural(people, "person", "people")} will no longer be able to open it. Their progress and results are kept, and come back if you add the course again.</p>
          ) : (
            <p>Nobody has been assigned this course. You can add it again at any time.</p>
          )}
        </ConfirmDialog>
      )}
    </div>
  );
}
