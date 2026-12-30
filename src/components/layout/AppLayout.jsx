import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import Sidebar from "./Sidebar";
import TopBar from "./TopBar";
import WelcomeTour from "./WelcomeTour";
import { useAuth } from "@/lib/AuthContext";

export default function AppLayout() {
  const { user, organisationId, organisation, completeTour } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);

  // First login: null means the server says this user hasn't seen the tour yet
  const tourDue = user?.tour_completed_at === null && pathname === "/dashboard";
  useEffect(() => {
    if (tourDue) setTourOpen(true);
  }, [tourDue]);

  const startTour = () => {
    navigate("/dashboard"); // the tour begins with the dashboard cards
    setTourOpen(true);
  };

  const closeTour = () => {
    setTourOpen(false);
    completeTour();
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      <Sidebar user={user} collapsed={collapsed} setCollapsed={setCollapsed} />
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <TopBar user={user} organisation={organisation} onStartTour={startTour} />
        <main className="flex-1 overflow-y-auto">
          <Outlet context={{ user, organisationId, organisation }} />
        </main>
      </div>
      {tourOpen && <WelcomeTour user={user} onClose={closeTour} />}
    </div>
  );
}