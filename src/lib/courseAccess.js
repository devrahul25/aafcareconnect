import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/api/apiClient";

/** Courses a super admin can give an organisation, with the ones it already has marked. */
export const useCourseAccess = (orgId, enabled = true) =>
  useQuery({
    queryKey: ["course-access", orgId],
    queryFn: () => apiClient.get(`/organizations/${orgId}/courses`).then((res) => res.data.data),
    enabled: Boolean(orgId) && enabled,
  });

/** Everything that shows who has which course. */
export const refreshCourseData = (queryClient) =>
  ["course-access", "courses", "course-enrolments", "learner-enrolments", "users", "dashboard", "organisations"].forEach((key) =>
    queryClient.invalidateQueries({ queryKey: [key] })
  );
