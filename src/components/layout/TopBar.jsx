import { useState, useRef, useEffect } from "react";
import { LogOut, ChevronDown, HelpCircle, Menu } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/api/apiClient";
import { useAuth } from "@/lib/AuthContext";

export default function TopBar({ user, actions, onStartTour, menuOpen, menuButtonRef, onOpenMenu }) {
  const { logout } = useAuth();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);
  const isSuperAdmin = user?.role === "super_admin";

  useEffect(() => {
    const handleOutside = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const { data: orgResponse } = useQuery({
    queryKey: ['organization', user?.organization_id],
    queryFn: () => apiClient.get(`/organizations/${user?.organization_id}`).then(res => res.data),
    enabled: !!user?.organization_id && !isSuperAdmin,
  });
  const organization = isSuperAdmin ? null : orgResponse?.data;

  return (
    <header className="h-14 bg-slate-50 flex items-center justify-between px-3 sm:px-6 flex-shrink-0 sticky top-0 z-20">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <button
          ref={menuButtonRef}
          type="button"
          onClick={onOpenMenu}
          aria-expanded={menuOpen}
          aria-label="Open menu"
          className="flex h-11 items-center gap-2 rounded-xl px-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 md:hidden"
        >
          <Menu size={20} /> Menu
        </button>
        <p className="hidden truncate text-sm font-semibold text-slate-600 md:block">{isSuperAdmin ? "AAF CareConnect platform" : organization?.name}</p>
      </div>
      <div className="flex items-center gap-2">
        {actions}
        {user && (
          <div
            ref={userMenuRef}
            data-tour="profile-menu"
            className="relative ml-1"
            onMouseEnter={() => setUserMenuOpen(true)}
            onMouseLeave={() => setUserMenuOpen(false)}
          >
            <button
              type="button"
              onClick={() => setUserMenuOpen((prev) => !prev)}
              aria-expanded={userMenuOpen}
              aria-haspopup="menu"
              className="flex items-center gap-2 rounded-xl px-2 py-1 hover:bg-white transition-colors cursor-pointer"
            >
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shadow-sm border border-slate-200 overflow-hidden ${
                isSuperAdmin ? 'bg-slate-900 text-white' : 'bg-white text-blue-600'
              }`}>
                {!isSuperAdmin && organization?.logo_url ? (
                  <img src={organization.logo_url} alt="Logo" className="w-full h-full object-contain p-0.5" />
                ) : (
                  (user.full_name || (isSuperAdmin ? "SA" : "U")).charAt(0).toUpperCase()
                )}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-semibold text-slate-800 leading-tight">{user.full_name || "User"}</p>
                <p className="text-[11px] text-slate-500 capitalize leading-tight">{user.role?.replace(/_/g, ' ') || "Admin"}</p>
              </div>
              <ChevronDown
                size={13}
                className={`hidden sm:block text-slate-400 transition-transform duration-150 ${
                  userMenuOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {userMenuOpen && (
              <div className="absolute right-0 top-full pt-1.5 w-48 z-50">
                <div
                  role="menu"
                  className="bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden py-1.5"
                >
                  <div className="px-3 py-2 border-b border-slate-100">
                    <p className="text-xs font-semibold text-slate-800 truncate">{user.full_name || "User"}</p>
                    <p className="text-[10px] text-slate-400 capitalize truncate">
                      {user.role?.replace(/_/g, ' ') || "Admin"}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setUserMenuOpen(false);
                      onStartTour();
                    }}
                    className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <HelpCircle size={14} />
                    <span>Take the tour</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setUserMenuOpen(false);
                      logout();
                    }}
                    className="w-full px-3 py-2 text-left text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <LogOut size={14} />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}