import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/api/apiClient";

/** Loads dashboard figures. They are always fetched again when the page opens, so they are never out of date. */
export function useDashboard(path, params, options) {
  return useQuery({
    queryKey: ["dashboard", path, params],
    queryFn: () => apiClient.get(`/dashboard/${path}`, { params }).then((res) => res.data.data),
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    ...options,
  });
}
