import { useAuth } from "@/lib/AuthContext";
import SuperAdminDashboard from "@/pages/dashboards/SuperAdminDashboard";
import OrganisationDashboard from "@/pages/dashboards/OrganisationDashboard";
import TeamDashboard from "@/pages/dashboards/TeamDashboard";
import LearnerDashboard from "@/pages/dashboards/LearnerDashboard";

export default function Dashboard() {
  const { user, hasRole, hasPermission } = useAuth();
  const name = user?.full_name?.trim().split(/\s+/)[0];

  if (hasRole("super_admin")) return <SuperAdminDashboard name={name} />;
  if (hasRole("org_admin")) return <OrganisationDashboard name={name} />;
  if (hasRole("trainer")) return <TeamDashboard name={name} />;
  // An organisation's own staff roles have no fixed level, so they go by what they may see
  const isLearner = !user?.role || user.role === "learner";
  if (!isLearner && ["reports", "learners", "compliance", "certificates"].some((r) => hasPermission(r, "read"))) {
    return <OrganisationDashboard name={name} />;
  }
  return <LearnerDashboard name={name} />;
}
