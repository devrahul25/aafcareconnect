import React, { useMemo, useState } from "react";
import PageHeader from "@/components/ui/PageHeader";
import { Clock, History, Download, Filter, FileText, Loader2 } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/api/apiClient";

const BAR_COLORS = ["bg-emerald-500", "bg-blue-500", "bg-amber-500", "bg-violet-500"];

export default function CPDRecord() {
  const { user } = useAuth();
  const currentYear = String(new Date().getFullYear());
  const [filterYear, setFilterYear] = useState("All");

  const { data: enrolments = [], isLoading: loadingEnrolments } = useQuery({
    queryKey: ["learner-enrolments", user?.id],
    queryFn: () =>
      apiClient.get(`/course-enrolments?userId=${user?.id}`).then((res) => res.data.data || []),
    enabled: !!user?.id,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });

  const { data: certs = [], isLoading: loadingCerts } = useQuery({
    queryKey: ["learner-certificates", user?.id],
    queryFn: () =>
      apiClient.get(`/cpd-certificates?user_id=${user?.id}`).then((res) => res.data.data || []),
    enabled: !!user?.id,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });

  const records = useMemo(() => {
    const items = [];
    const seenTitles = new Set();

    certs.forEach((c) => {
      const titleKey = (c.title || "").trim().toLowerCase();
      if (titleKey) seenTitles.add(titleKey);
      const rawDate = c.issue_date || c.created_at;
      const d = rawDate ? new Date(rawDate) : null;
      items.push({
        id: `cert-${c.id}`,
        title: c.title,
        type: c.provider ? `Certificate (${c.provider})` : "CPD Certificate",
        category: c.category || "General",
        hours: Number(c.cpd_hours) || 0,
        dateObj: d && !isNaN(d.getTime()) ? d : null,
        date: d && !isNaN(d.getTime()) ? d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—",
        year: d && !isNaN(d.getTime()) ? String(d.getFullYear()) : "",
      });
    });

    enrolments
      .filter((e) => e.status === "COMPLETED" && e.course)
      .forEach((e) => {
        const course = e.course;
        const certTitleKey = (course.certificate_title || "").trim().toLowerCase();
        const courseTitleKey = (course.title || "").trim().toLowerCase();
        if ((certTitleKey && seenTitles.has(certTitleKey)) || (courseTitleKey && seenTitles.has(courseTitleKey))) {
          return;
        }
        const hrs =
          Number(course.cpd_hours) > 0
            ? Number(course.cpd_hours)
            : course.duration_minutes > 0
            ? Number((course.duration_minutes / 60).toFixed(1))
            : 0;
        const rawDate = e.completed_date || e.updated_at;
        const d = rawDate ? new Date(rawDate) : null;
        items.push({
          id: `enr-${e.id}`,
          title: course.title,
          type: "Online Course",
          category: course.category || "General",
          hours: hrs,
          dateObj: d && !isNaN(d.getTime()) ? d : null,
          date: d && !isNaN(d.getTime()) ? d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—",
          year: d && !isNaN(d.getTime()) ? String(d.getFullYear()) : "",
        });
      });

    return items.sort((a, b) => (b.dateObj?.getTime() || 0) - (a.dateObj?.getTime() || 0));
  }, [certs, enrolments]);

  const availableYears = useMemo(() => {
    const yrs = new Set(records.map((r) => r.year).filter(Boolean));
    yrs.add(currentYear);
    return Array.from(yrs).sort((a, b) => Number(b) - Number(a));
  }, [records, currentYear]);

  const filteredRecords = useMemo(
    () => records.filter((r) => filterYear === "All" || r.year === filterYear),
    [records, filterYear]
  );

  const totalHours = useMemo(
    () => records.reduce((sum, r) => sum + (Number(r.hours) || 0), 0),
    [records]
  );

  const targetHours = 40;
  const pctComplete = Math.min(100, Math.round((totalHours / targetHours) * 100));

  const categoryBreakdown = useMemo(() => {
    const map = {};
    records.forEach((r) => {
      const cat = r.category || "General";
      map[cat] = (map[cat] || 0) + (Number(r.hours) || 0);
    });
    return Object.entries(map)
      .map(([name, hours]) => ({ name, hours }))
      .sort((a, b) => b.hours - a.hours)
      .slice(0, 4);
  }, [records]);

  const handleExport = () => {
    const header = ["Activity Title", "Type", "Category", "Date Completed", "CPD Hours"];
    const rows = filteredRecords.map((r) => [
      `"${(r.title || "").replace(/"/g, '""')}"`,
      `"${(r.type || "").replace(/"/g, '""')}"`,
      `"${(r.category || "").replace(/"/g, '""')}"`,
      `"${r.date}"`,
      r.hours.toFixed(1),
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cpd-record-${filterYear.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loadingEnrolments || loadingCerts) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-slate-400">
        <Loader2 className="w-8 h-8 animate-spin mb-4" />
        <p>Loading your CPD record...</p>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 animate-fade-in max-w-[1440px] mx-auto">
      <PageHeader
        title="CPD Record"
        subtitle="Track your Continuing Professional Development hours and activities"
        actions={
          <button
            onClick={handleExport}
            disabled={filteredRecords.length === 0}
            className="h-9 px-4 text-sm font-semibold bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition-colors disabled:opacity-50"
          >
            <Download size={16} /> Export Record
          </button>
        }
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card p-6 bg-gradient-to-br from-blue-600 to-blue-800 text-white border-0">
          <div className="flex items-center gap-2 mb-4 text-blue-100">
            <Clock size={20} />
            <h3 className="font-semibold text-sm">Total CPD Hours</h3>
          </div>
          <div className="text-4xl font-heading font-bold">
            {totalHours.toFixed(1)}
            <span className="text-xl font-medium text-blue-200 ml-1">hrs</span>
          </div>
          <div className="mt-4 pt-4 border-t border-blue-500/30 flex justify-between text-sm">
            <span className="text-blue-200">Target: {targetHours} hrs</span>
            <span className="font-bold text-white">{pctComplete}% Complete</span>
          </div>
        </div>

        <div className="card p-6 md:col-span-2">
          <h3 className="font-semibold text-slate-900 mb-4 text-sm">Hours by Category</h3>
          {categoryBreakdown.length === 0 ? (
            <p className="text-sm text-slate-500 py-6">Complete a course or log CPD certificates to see hours by category.</p>
          ) : (
            <div className="space-y-4">
              {categoryBreakdown.map((cat, idx) => {
                const widthPct = totalHours > 0 ? Math.max(4, Math.round((cat.hours / totalHours) * 100)) : 0;
                return (
                  <div key={cat.name}>
                    <div className="flex justify-between text-xs font-medium mb-1">
                      <span className="text-slate-600">{cat.name}</span>
                      <span className="text-slate-900">{cat.hours.toFixed(1)} hrs</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${BAR_COLORS[idx % BAR_COLORS.length]}`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* History Table */}
      <div className="card p-0 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <History size={18} className="text-blue-600" /> Learning History
          </h3>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <Filter size={16} /> Filter by Year:
            </div>
            <select
              value={filterYear}
              onChange={(e) => setFilterYear(e.target.value)}
              className="h-8 px-2 text-sm bg-slate-50 border border-slate-200 rounded outline-none focus:ring-2 focus:ring-blue-100"
            >
              <option value="All">All Time</option>
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/50 text-slate-500 font-medium">
              <tr>
                <th className="px-4 py-3 font-medium">Activity Title</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium text-center">Date Completed</th>
                <th className="px-4 py-3 font-medium text-center">CPD Hours</th>
                <th className="px-4 py-3 font-medium text-right">Evidence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecords.map((h) => (
                <tr key={h.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-4 py-4 font-semibold text-slate-900">{h.title}</td>
                  <td className="px-4 py-4 text-slate-600">{h.type}</td>
                  <td className="px-4 py-4">
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                      {h.category}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-center text-slate-700">{h.date}</td>
                  <td className="px-4 py-4 text-center font-bold text-blue-600">+{h.hours.toFixed(1)}</td>
                  <td className="px-4 py-4 text-right">
                    <span className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 border border-emerald-200 rounded text-emerald-700 inline-flex items-center gap-1">
                      <FileText size={12} /> Verified
                    </span>
                  </td>
                </tr>
              ))}
              {filteredRecords.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No CPD records found for the selected period.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
