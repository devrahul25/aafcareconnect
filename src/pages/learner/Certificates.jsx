import React, { useMemo, useState } from "react";
import PageHeader from "@/components/ui/PageHeader";
import { Award, Download, Search, FileText, Loader2 } from "lucide-react";
import CertificateViewer from "@/components/cpd/CertificateViewer";
import { computeCertificateExpiry } from "@/components/course/CertificateTemplate";
import { useAuth } from "@/lib/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/api/apiClient";

export default function Certificates() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [selectedCert, setSelectedCert] = useState(null);

  const learnerName = user?.full_name || "Learner";

  const { data: certs = [], isLoading: loadingCerts } = useQuery({
    queryKey: ["learner-certificates", user?.id],
    queryFn: () =>
      apiClient.get(`/cpd-certificates?user_id=${user?.id}`).then((res) => res.data.data || []),
    enabled: !!user?.id,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });

  const { data: enrolments = [], isLoading: loadingEnrolments } = useQuery({
    queryKey: ["learner-enrolments", user?.id],
    queryFn: () =>
      apiClient.get(`/course-enrolments?userId=${user?.id}`).then((res) => res.data.data || []),
    enabled: !!user?.id,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });

  const certificateList = useMemo(() => {
    const items = [];
    const seen = new Set();

    certs.forEach((c) => {
      const key = (c.title || "").trim().toLowerCase();
      if (key) seen.add(key);
      const isExpired =
        c.status === "EXPIRED" || (c.expiry_date && new Date(c.expiry_date) < new Date());
      items.push({
        certId: `CERT-${String(c.id).substring(0, 8).toUpperCase()}`,
        title: c.title,
        person: learnerName,
        provider: c.provider || "AAF CareConnect",
        issued: c.issue_date || c.created_at,
        expiry: c.expiry_date,
        status: isExpired ? "expired" : "valid",
        hours: Number(c.cpd_hours) || 0,
        category: c.category || "General",
        verified: Boolean(c.verified),
      });
    });

    enrolments
      .filter((e) => e.status === "COMPLETED" && e.course && e.course.certificate_enabled !== false)
      .forEach((e) => {
        const course = e.course;
        const certTitle = (course.certificate_title || course.title || "").trim();
        if (seen.has(certTitle.toLowerCase()) || seen.has((course.title || "").trim().toLowerCase())) {
          return;
        }
        const issueDate = e.completed_date || e.updated_at;
        const computedExp = issueDate ? computeCertificateExpiry(issueDate, course.expiry_months) : null;
        const expiryDate = computedExp ? computedExp.toISOString() : null;
        const hours =
          Number(course.cpd_hours) > 0
            ? Number(course.cpd_hours)
            : course.duration_minutes > 0
            ? Number((course.duration_minutes / 60).toFixed(1))
            : 0;
        items.push({
          certId: `ENR-${String(e.id).substring(0, 8).toUpperCase()}`,
          title: certTitle,
          person: learnerName,
          provider: "AAF CareConnect",
          issued: issueDate,
          expiry: expiryDate,
          status: expiryDate && new Date(expiryDate) < new Date() ? "expired" : "valid",
          hours,
          level: course.level,
          category: course.category || "General",
          verified: true,
        });
      });

    return items;
  }, [certs, enrolments, learnerName]);

  const filtered = certificateList.filter(
    (c) =>
      (c.title || "").toLowerCase().includes(search.toLowerCase()) ||
      (c.certId || "").toLowerCase().includes(search.toLowerCase())
  );

  if (loadingCerts || loadingEnrolments) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-slate-400">
        <Loader2 className="w-8 h-8 animate-spin mb-4" />
        <p>Loading your certificates...</p>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 animate-fade-in max-w-[1440px] mx-auto">
      <PageHeader
        title="My Certificates"
        subtitle="View and download your earned course certificates"
      />

      <div className="card p-0 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div className="relative w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Search certificates..."
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border-none rounded-lg text-sm focus:ring-2 focus:ring-blue-100 outline-none"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/50 text-slate-500 font-medium">
              <tr>
                <th className="px-4 py-3 font-medium">Course Name</th>
                <th className="px-4 py-3 font-medium">Certificate Number</th>
                <th className="px-4 py-3 font-medium">Issue Date</th>
                <th className="px-4 py-3 font-medium">Expiry Date</th>
                <th className="px-4 py-3 font-medium text-center">Status</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    No certificates earned yet. Complete a course to earn your certificate.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.certId} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
                            c.status === "valid"
                              ? "bg-emerald-50 text-emerald-600"
                              : "bg-red-50 text-red-600"
                          }`}
                        >
                          <Award size={20} />
                        </div>
                        <div>
                          <span className="font-bold text-slate-900 block">{c.title}</span>
                          {c.hours > 0 && (
                            <span className="text-xs text-slate-500">{c.hours} CPD hrs</span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 font-mono text-xs text-slate-500">{c.certId}</td>
                    <td className="px-4 py-4 text-slate-700">
                      {c.issued ? new Date(c.issued).toLocaleDateString("en-GB") : "—"}
                    </td>
                    <td className="px-4 py-4 text-slate-700">
                      {c.expiry ? new Date(c.expiry).toLocaleDateString("en-GB") : "No expiry"}
                    </td>
                    <td className="px-4 py-4 text-center">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold border ${
                          c.status === "valid"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-red-50 text-red-700 border-red-200"
                        }`}
                      >
                        {c.status === "valid" ? "Valid" : "Expired"}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setSelectedCert({ ...c, person: learnerName, autoDownload: false })}
                          className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <FileText size={14} /> View
                        </button>
                        <button
                          onClick={() => setSelectedCert({ ...c, person: learnerName, autoDownload: true })}
                          className="px-3 py-1.5 text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Download size={14} /> PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedCert && (
        <CertificateViewer cert={selectedCert} onClose={() => setSelectedCert(null)} />
      )}
    </div>
  );
}
