import React, { useState, useMemo } from "react";
import { Search, Loader2, BookOpen, RefreshCw, Users, X, CheckCircle2, Trash2 } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/api/apiClient";
import { format } from "date-fns";
import { toast } from "@/components/ui/use-toast";

function AssignLearnersModal({ course, orgId, onClose }) {
  const queryClient = useQueryClient();
  const [learnerSearch, setLearnerSearch] = useState("");
  const [selectedUserIds, setSelectedUserIds] = useState([]);

  const { data: learners = [], isLoading: loadingLearners } = useQuery({
    queryKey: ['users', { orgId, role: 'learner' }],
    queryFn: async () => {
      const params = { role: 'learner', limit: 200 };
      if (orgId) params.organization_id = orgId;
      const res = await apiClient.get('/users', { params });
      return res.data.data || [];
    },
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const { data: courseEnrolments = [], isLoading: loadingEnrolments, refetch: refetchCourseEnrolments } = useQuery({
    queryKey: ['course-enrolments', 'by-course', course.id, orgId || 'current'],
    queryFn: async () => {
      const params = { course_id: course.id };
      if (orgId) params.organization_id = orgId;
      const res = await apiClient.get('/course-enrolments', { params });
      return res.data.data || [];
    },
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const enrolmentByUserId = useMemo(() => {
    const map = new Map();
    courseEnrolments.forEach((e) => {
      if (e.user_id) map.set(e.user_id, e);
    });
    return map;
  }, [courseEnrolments]);

  const filteredLearners = learners.filter((l) =>
    (l.full_name || '').toLowerCase().includes(learnerSearch.toLowerCase()) ||
    (l.email || '').toLowerCase().includes(learnerSearch.toLowerCase())
  );

  const unassignedIds = useMemo(
    () => filteredLearners.filter((l) => !enrolmentByUserId.has(l.id)).map((l) => l.id),
    [filteredLearners, enrolmentByUserId]
  );

  const assignMutation = useMutation({
    mutationFn: async (userIds) => {
      const config = orgId ? { params: { organization_id: orgId } } : undefined;
      const results = await Promise.allSettled(
        userIds.map((userId) =>
          apiClient.post(
            '/course-enrolments',
            {
              user_id: userId,
              course_id: course.id,
              ...(orgId ? { organization_id: orgId } : {}),
            },
            config
          )
        )
      );
      const succeeded = results.filter((r) => r.status === 'fulfilled').length;
      const failed = results.filter((r) => r.status === 'rejected').length;
      if (succeeded === 0 && failed > 0) {
        const firstErr = results.find((r) => r.status === 'rejected')?.reason;
        const msg = firstErr?.response?.data?.error?.message || firstErr?.response?.data?.error || 'Failed to assign course';
        throw new Error(typeof msg === 'string' ? msg : 'Failed to assign course');
      }
      return { succeeded, failed };
    },
    onSuccess: ({ succeeded, failed }) => {
      toast({
        title: "Course Assigned",
        description:
          failed > 0
            ? `Assigned to ${succeeded} learner(s); ${failed} failed.`
            : `Assigned "${course.title}" to ${succeeded} learner(s).`,
      });
      setSelectedUserIds([]);
      refetchCourseEnrolments();
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      queryClient.invalidateQueries({ queryKey: ['course-enrolments'] });
      queryClient.invalidateQueries({ queryKey: ['learner-enrolments'] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => {
      toast({
        title: "Assignment Failed",
        description: err.message || "Unable to assign course to selected learners.",
        variant: "destructive",
      });
    },
  });

  const unassignMutation = useMutation({
    mutationFn: (enrolmentId) => {
      const config = orgId ? { params: { organization_id: orgId } } : undefined;
      return apiClient.delete(`/course-enrolments/${enrolmentId}`, config);
    },
    onSuccess: () => {
      toast({ title: "Learner Unassigned", description: `Removed "${course.title}" from learner.` });
      refetchCourseEnrolments();
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      queryClient.invalidateQueries({ queryKey: ['course-enrolments'] });
      queryClient.invalidateQueries({ queryKey: ['learner-enrolments'] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => {
      const msg = err.response?.data?.error?.message || err.response?.data?.error || "Failed to unassign course";
      toast({ title: "Error", description: typeof msg === 'string' ? msg : "Failed to unassign", variant: "destructive" });
    },
  });

  const toggleSelect = (userId) => {
    setSelectedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const allUnassignedSelected =
    unassignedIds.length > 0 && unassignedIds.every((id) => selectedUserIds.includes(id));

  const toggleSelectAll = () => {
    if (allUnassignedSelected) {
      setSelectedUserIds((prev) => prev.filter((id) => !unassignedIds.includes(id)));
    } else {
      setSelectedUserIds((prev) => Array.from(new Set([...prev, ...unassignedIds])));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-lg text-slate-900">Assign Learners</h3>
            <p className="text-xs text-slate-500 mt-0.5 truncate max-w-md">{course.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-3 bg-slate-50/50">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Search learners..."
              value={learnerSearch}
              onChange={(e) => setLearnerSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
          {unassignedIds.length > 0 && (
            <button
              type="button"
              onClick={toggleSelectAll}
              className="px-3 py-2 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap"
            >
              {allUnassignedSelected ? "Clear Selection" : `Select All (${unassignedIds.length})`}
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {loadingLearners || loadingEnrolments ? (
            <div className="py-12 text-center text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-500" />
              Loading learners...
            </div>
          ) : filteredLearners.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-8">No learners found in this organisation.</p>
          ) : (
            filteredLearners.map((learner) => {
              const existingEnrolment = enrolmentByUserId.get(learner.id);
              const isChecked = selectedUserIds.includes(learner.id);

              return (
                <div
                  key={learner.id}
                  onClick={() => !existingEnrolment && toggleSelect(learner.id)}
                  className={`flex items-center justify-between p-3 rounded-xl border transition-colors ${
                    existingEnrolment
                      ? "bg-slate-50 border-slate-200"
                      : isChecked
                      ? "bg-blue-50/70 border-blue-300 cursor-pointer"
                      : "bg-white border-slate-200 hover:bg-slate-50 cursor-pointer"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {!existingEnrolment ? (
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleSelect(learner.id)}
                        onClick={(e) => e.stopPropagation()}
                        className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
                      />
                    ) : (
                      <CheckCircle2 size={16} className="text-emerald-600 flex-shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{learner.full_name || learner.email}</p>
                      <p className="text-xs text-slate-500 truncate">{learner.email}</p>
                    </div>
                  </div>

                  {existingEnrolment && (
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          existingEnrolment.status === "COMPLETED"
                            ? "bg-emerald-100 text-emerald-700"
                            : existingEnrolment.status === "IN_PROGRESS"
                            ? "bg-blue-100 text-blue-700"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {existingEnrolment.status === "ENROLLED" ? "ASSIGNED" : existingEnrolment.status}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (window.confirm(`Unassign "${course.title}" from ${learner.full_name || learner.email}?`)) {
                            unassignMutation.mutate(existingEnrolment.id);
                          }
                        }}
                        disabled={unassignMutation.isPending}
                        className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                        title="Unassign Learner"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500">
            {courseEnrolments.length} currently assigned
            {selectedUserIds.length > 0 ? ` · ${selectedUserIds.length} selected` : ""}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-100"
            >
              Close
            </button>
            <button
              type="button"
              disabled={selectedUserIds.length === 0 || assignMutation.isPending}
              onClick={() => assignMutation.mutate(selectedUserIds)}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
            >
              {assignMutation.isPending && <Loader2 size={14} className="animate-spin" />}
              Assign Selected ({selectedUserIds.length})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function OACourses({ orgId }) {
  const [search, setSearch] = useState("");
  const [assigningCourse, setAssigningCourse] = useState(null);

  const { data: response, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: ['courses', orgId || 'current'],
    queryFn: () => {
      const params = orgId ? { organization_id: orgId } : {};
      return apiClient.get('/courses', { params }).then(res => res.data);
    },
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    refetchInterval: 15000,
  });

  const courses = (response?.data || []).filter(c => !c.is_template && c.status !== 'ARCHIVED');

  const filteredCourses = courses.filter(c =>
    (c.title?.toLowerCase() || '').includes(search.toLowerCase()) ||
    (c.category?.toLowerCase() || '').includes(search.toLowerCase())
  );

  return (
    <div className="p-6 space-y-6 animate-fade-in max-w-[1440px] mx-auto">
      <PageHeader
        title="Courses"
        subtitle="View courses assigned to your organisation by the Super Admin"
        actions={
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="h-9 px-3.5 text-sm font-semibold bg-white border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 flex items-center gap-2 transition-colors disabled:opacity-60"
          >
            <RefreshCw size={15} className={isFetching ? 'animate-spin' : ''} />
            Refresh
          </button>
        }
      />

      <div className="card p-0 overflow-hidden shadow-sm border border-slate-200/60">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="relative w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Search courses by title or category..."
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-100 focus:border-blue-300 outline-none transition-all"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-100">
              <tr>
                <th className="px-6 py-4">Course Details</th>
                <th className="px-6 py-4">Level</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Learners</th>
                <th className="px-6 py-4">Assigned On</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan="6" className="px-6 py-12 text-center text-slate-500">
                    <Loader2 className="animate-spin mx-auto mb-3 text-blue-500" size={28} />
                    <p>Loading assigned courses...</p>
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan="6" className="px-6 py-12 text-center text-red-500">
                    Failed to load courses. Please try again.
                    {error && (
                      <div className="text-xs mt-2 font-mono break-words opacity-75">
                        {error?.response?.data?.error || error.message || String(error)}
                      </div>
                    )}
                  </td>
                </tr>
              ) : filteredCourses.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-6 py-12 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center">
                      <BookOpen className="w-12 h-12 text-slate-300 mb-3" />
                      <p className="text-base font-medium text-slate-900">No courses assigned yet</p>
                      <p className="text-sm mt-1">Courses assigned by the Super Admin will appear here.</p>
                    </div>
                  </td>
                </tr>
              ) : filteredCourses.map((course) => (
                <tr key={course.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0 text-blue-600">
                        <BookOpen size={20} />
                      </div>
                      <div>
                        <span className="font-bold text-slate-900 block mb-0.5">{course.title}</span>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span className="bg-slate-100 px-2 py-0.5 rounded-md font-medium text-slate-600 border border-slate-200">
                            {course.category || 'General'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center px-2 py-1 rounded-md text-[11px] font-bold border uppercase tracking-wider
                      ${course.level === 'FOUNDATION' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                        course.level === 'INTERMEDIATE' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                        'bg-red-50 text-red-700 border-red-200'}`}>
                      {course.level}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center px-2 py-1 rounded-md text-[11px] font-bold border uppercase tracking-wider
                      ${course.status === 'PUBLISHED' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                        course.status === 'DRAFT' ? 'bg-slate-50 text-slate-600 border-slate-200' :
                        'bg-rose-50 text-rose-700 border-rose-200'}`}>
                      {course.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-slate-600 text-sm font-semibold">
                    {course._count?.enrolments ?? 0}
                  </td>
                  <td className="px-6 py-4 text-slate-500 text-sm font-medium">
                    {format(new Date(course.created_at), 'MMM d, yyyy')}
                  </td>
                  <td className="px-6 py-4 text-right">
                    {course.status === 'PUBLISHED' && (
                      <button
                        type="button"
                        onClick={() => setAssigningCourse(course)}
                        className="h-8 px-3 text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 rounded-lg hover:bg-blue-100 inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Users size={13} /> Assign Learners
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {assigningCourse && (
        <AssignLearnersModal
          course={assigningCourse}
          orgId={orgId}
          onClose={() => setAssigningCourse(null)}
        />
      )}
    </div>
  );
}
