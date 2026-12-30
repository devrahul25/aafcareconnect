import React, { useState } from "react";
import { Search, UserPlus, UserCog, Download, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import PageHeader from "@/components/ui/PageHeader";
import { apiClient } from "@/api/apiClient";
import UserDrawerEnhanced from "@/components/admin/UserDrawerEnhanced";
import RequirePermission from "@/components/RequirePermission";
import { useQuery } from "@tanstack/react-query";

export default function Learners({ orgId }) {
  const [search, setSearch] = useState("");
  const [selectedLearner, setSelectedLearner] = useState(null);

  const { data: learners = [], isLoading: loading, isError } = useQuery({
    queryKey: ['users', { orgId, role: 'learner' }],
    queryFn: async () => {
      const params = { role: 'learner', limit: 1000 };
      if (orgId) params.organization_id = orgId;
      const res = await apiClient.get('/users', { params });
      return res.data.data || [];
    },
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    refetchInterval: 15000,
  });

  const query = search.trim().toLowerCase();
  const visibleLearners = learners.filter((l) =>
    `${l.full_name || ''} ${l.email || ''}`.toLowerCase().includes(query)
  );

  const exportCsv = () => {
    const rows = [
      ["Name", "Email", "Courses completed", "Courses assigned", "Compliance %", "Certificates", "CPD hours"],
      ...visibleLearners.map((l) => [
        l.full_name, l.email, l.metrics?.completedCourses || 0, l.metrics?.assignedCourses || 0,
        l.metrics?.complianceScore || 0, l.metrics?.certificates || 0, l.metrics?.cpdHours || 0,
      ]),
    ];
    // A leading apostrophe stops spreadsheets running a name that starts like a formula
    const cell = (value) => `"${String(value ?? "").replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    const csv = "\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "learners.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 space-y-6 animate-fade-in max-w-[1440px] mx-auto">
      <PageHeader 
        title="Learners" 
        subtitle="Manage learners, assign training, and view compliance"
        actions={
          <div className="flex items-center gap-2">
            <button onClick={exportCsv} disabled={visibleLearners.length === 0} className="h-9 px-4 text-sm font-semibold bg-white border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 disabled:opacity-50 flex items-center gap-2 transition-colors">
              <Download size={16} /> Export
            </button>
            <RequirePermission resource="learners" action="create">
              <Link to={orgId ? `/orgadmin/learners/create?org=${orgId}` : "/orgadmin/learners/create"} className="h-9 px-4 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-500 flex items-center gap-2 transition-colors">
                <UserPlus size={16} /> Create Learner
              </Link>
            </RequirePermission>
          </div>
        }
      />

      <div className="card p-0 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div className="relative w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input 
              type="text" 
              placeholder="Search learners by name or email..."
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border-none rounded-lg text-sm focus:ring-2 focus:ring-blue-100 outline-none"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/50 text-slate-500 font-medium">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium text-center">Courses (Done/Assigned)</th>
                <th className="px-4 py-3 font-medium">Compliance</th>
                <th className="px-4 py-3 font-medium text-center">Certificates</th>
                <th className="px-4 py-3 font-medium text-center">CPD Hours</th>
                <th className="px-4 py-3 font-medium">Last Active</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="8" className="px-4 py-8 text-center text-slate-500">
                    <Loader2 className="animate-spin mx-auto mb-2" size={24} />
                    Loading learners...
                  </td>
                </tr>
              ) : visibleLearners.length === 0 ? (
                <tr>
                  <td colSpan="8" className="px-4 py-8 text-center text-slate-500">
                    {isError ? "Learners could not be loaded. Please refresh the page or sign in again." : "No learners found."}
                  </td>
                </tr>
              ) : visibleLearners.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-600 flex-shrink-0">
                        {l.full_name?.split(' ').map(n=>n[0]).join('') || 'U'}
                      </div>
                      <span className="font-semibold text-slate-900">{l.full_name || 'User'}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{l.email}</td>
                  <td className="px-4 py-3 text-center">
                    <span className="font-medium text-slate-900">{l.metrics?.completedCourses || 0}</span>
                    <span className="text-slate-400 mx-1">/</span>
                    <span className="text-slate-500">{l.metrics?.assignedCourses || 0}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                      (l.metrics?.complianceScore || 0) >= 90 ? "bg-emerald-100 text-emerald-700 border-emerald-200" :
                      (l.metrics?.complianceScore || 0) >= 75 ? "bg-amber-100 text-amber-700 border-amber-200" :
                      "bg-rose-100 text-rose-700 border-rose-200"
                    }`}>
                      {l.metrics?.complianceScore || 0}%
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center text-slate-600 font-medium">{l.metrics?.certificates || 0}</td>
                  <td className="px-4 py-3 text-center text-slate-600 font-medium">{l.metrics?.cpdHours || 0}h</td>
                  <td className="px-4 py-3 text-slate-500 text-xs">
                    {l.last_login_at ? new Date(l.last_login_at).toLocaleDateString() : 'Never'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <RequirePermission resource="learners" action="update">
                      <button 
                        onClick={() => setSelectedLearner({
                          id: l.id,
                          name: l.full_name || 'User',
                          role: 'Learner',
                          passportId: l.id.substring(0, 8).toUpperCase(),
                          riskLevel: 'low',
                          complianceScore: l.metrics?.complianceScore || 0,
                          certificates: l.metrics?.certificates || 0,
                          cpdHours: l.metrics?.cpdHours || 0,
                          mandatoryPct: l.metrics?.complianceScore || 0,
                          skillsScore: 0,
                          renewalsDue: 0,
                          email: l.email || '',
                          lastActivity: l.last_login_at ? new Date(l.last_login_at).toLocaleDateString() : 'Never',
                          avatarColor: "bg-slate-600",
                          avatar: l.full_name?.split(' ').map(n=>n[0]).join('') || 'U'
                        })}
                        className="text-slate-400 hover:text-blue-600 p-1 rounded transition-colors" 
                        title="Manage Learner"
                      >
                        <UserCog size={16} />
                      </button>
                    </RequirePermission>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {selectedLearner && (
        <UserDrawerEnhanced 
          user={selectedLearner} 
          orgId={orgId}
          onClose={() => setSelectedLearner(null)} 
        />
      )}
    </div>
  );
}
