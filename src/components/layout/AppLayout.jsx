import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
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
  // Phones only: the menu slides in over the page
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef(null);

  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    if (!menuOpen || tourOpen) return undefined;
    const menuButton = menuButtonRef.current;
    document.querySelector('[data-tour^="nav:"]')?.focus({ preventScroll: true });
    const onKey = (e) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      menuButton?.focus({ preventScroll: true });
    };
  }, [menuOpen, tourOpen]);

  // The tour points at menu items, so on phones it opens the menu for them
  const showTourTarget = useCallback((target) => setMenuOpen(Boolean(target?.startsWith("nav:"))), []);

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
    setMenuOpen(false);
    setTourOpen(false);
    completeTour();
  };

  return (
    <div className="relative flex h-screen overflow-hidden bg-slate-50">
      {menuOpen && <div aria-hidden="true" onClick={() => setMenuOpen(false)} className="fixed inset-0 z-30 bg-slate-900/50 md:hidden" />}
      <Sidebar user={user} collapsed={collapsed && !menuOpen} setCollapsed={setCollapsed} menuOpen={menuOpen} />
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <TopBar user={user} organisation={organisation} onStartTour={startTour} menuOpen={menuOpen} menuButtonRef={menuButtonRef} onOpenMenu={() => setMenuOpen(true)} />
        <main className="relative flex-1 overflow-y-auto">
          <Suspense fallback={<div role="status" aria-label="Loading page" className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-[3px] border-slate-200 border-t-blue-600" /></div>}>
            <Outlet context={{ user, organisationId, organisation }} />
          </Suspense>
        </main>
      </div>
      {tourOpen && <WelcomeTour user={user} onClose={closeTour} onStep={showTourTarget} />}
    </div>
  );
}