import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { Award, Download, CheckCircle2, BookOpen, Clock, Loader2 } from "lucide-react";
import confetti from "canvas-confetti";
import CertificateTemplate, {
  computeCertificateExpiry,
  formatCertDate,
  resolveValidityMonths,
} from "./CertificateTemplate";
import { downloadCertificateFromElement } from "@/lib/certificatePdf";
import { useAuth } from "@/lib/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/api/apiClient";
import { toast } from "@/components/ui/use-toast";

// The certificate is drawn at a fixed size and scaled down to fit the page
const CERT_WIDTH = 1050;
const CERT_HEIGHT = 742;
const MAX_SCALE = 0.72;

export default function CertificateScreen({ course, learnerName, organisationName, organisationLogo }) {
  const { user } = useAuth();
  const [downloading, setDownloading] = useState(false);
  const previewRef = useRef(null);
  const [scale, setScale] = useState(MAX_SCALE);

  useLayoutEffect(() => {
    const fit = () => setScale(Math.min(MAX_SCALE, previewRef.current.clientWidth / CERT_WIDTH));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(previewRef.current);
    return () => observer.disconnect();
  }, []);

  const certIdRef = useRef(course?.cert_id || `AAF-ORG-2026-${Math.floor(100000 + Math.random() * 900000)}`);
  const effectiveCertId = course?.cert_id || certIdRef.current;

  const { data: orgRes } = useQuery({
    queryKey: ["organization", user?.organization_id],
    queryFn: () => apiClient.get(`/organizations/${user?.organization_id}`).then((res) => res.data),
    enabled: !!user?.organization_id && (!organisationName || !organisationLogo),
  });

  const org = orgRes?.data || {};
  const effectiveOrgName = organisationName || org.name || "AAF CareConnect";
  const effectiveOrgLogo = organisationLogo || org.certificate_logo_url || org.logo_url || null;
  const earnedCpd =
    Number(course?.cpd_hours) > 0
      ? Number(course.cpd_hours)
      : course?.duration_minutes > 0
      ? Number((course.duration_minutes / 60).toFixed(1))
      : 0;
  const issueDate = course?.issued_at ? new Date(course.issued_at) : new Date();
  const validMonths = resolveValidityMonths(course?.expiry_months);
  const expiryDate = course?.expiry_date
    ? new Date(course.expiry_date)
    : computeCertificateExpiry(issueDate, course?.expiry_months);
  const validityLabel = expiryDate
    ? `${formatCertDate(expiryDate)} (${validMonths} ${validMonths === 1 ? "month" : "months"})`
    : "No expiry";

  useEffect(() => {
    confetti({ particleCount: 140, spread: 90, origin: { y: 0.45 }, colors: ["#2563eb", "#10b981", "#f59e0b", "#8b5cf6"] });
    const t = setTimeout(() => confetti({ particleCount: 70, spread: 120, origin: { y: 0.3 }, colors: ["#2563eb", "#10b981", "#f59e0b", "#8b5cf6"] }), 400);
    return () => clearTimeout(t);
  }, []);

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const safeTitle = String(course?.certificate_title || course?.title || "Completion").replace(/[\\/:*?"<>|]/g, "-");
      await downloadCertificateFromElement("learner-course-certificate", `Certificate - ${safeTitle}.pdf`);
    } catch (err) {
      console.error("Failed to download certificate:", err);
      toast({
        title: "Download Failed",
        description: "Unable to generate certificate PDF. Please try again.",
        variant: "destructive",
      });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-3 sm:p-6">
      <div className="max-w-4xl mx-auto">
        <div className="card p-4 sm:p-8 text-center border-emerald-200 shadow-sm">
          <div className="w-16 h-16 rounded-full bg-emerald-50 flex items-center justify-center mx-auto mb-3">
            <Award size={36} className="text-emerald-600" />
          </div>
          <h2 className="font-heading font-bold text-2xl text-slate-900 mb-1">Congratulations!</h2>
          <p className="text-slate-500 text-sm mb-6">
            You've completed <span className="font-semibold text-slate-900">{course?.title}</span>
            {earnedCpd > 0 ? (
              <>
                {" "}and earned a certificate worth{" "}
                <span className="font-bold text-emerald-600">{earnedCpd} CPD {earnedCpd === 1 ? "hour" : "hours"}</span>.
              </>
            ) : (
              " and earned your completion certificate."
            )}
          </p>

          {/* High-Fidelity Certificate Preview Card */}
          <div className="mb-6 rounded-2xl border border-slate-200 bg-[#FCFBF7] shadow-inner p-2 sm:p-4">
            <div ref={previewRef} className="flex justify-center overflow-hidden">
              <div style={{ width: `${CERT_WIDTH * scale}px`, height: `${CERT_HEIGHT * scale}px`, position: "relative", flexShrink: 0 }}>
                <div style={{ width: `${CERT_WIDTH}px`, height: `${CERT_HEIGHT}px`, transform: `scale(${scale})`, transformOrigin: "top left" }}>
                  <CertificateTemplate
                    id="learner-course-certificate"
                    learnerName={learnerName || "Learner"}
                    courseTitle={course?.certificate_title || course?.title || "Training Course"}
                    organisationName={effectiveOrgName}
                    organisationLogo={effectiveOrgLogo}
                    issueDate={issueDate}
                    expiryDate={expiryDate}
                    level={course?.level || "Foundation"}
                    category={course?.category || "General"}
                    cpdHours={earnedCpd}
                    certNumber={effectiveCertId}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Status row */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3 mb-6 max-w-2xl mx-auto">
            <div className="bg-emerald-50 rounded-xl p-2 sm:p-3">
              <CheckCircle2 size={16} className="text-emerald-600 mx-auto mb-1" />
              <p className="text-xs font-semibold text-emerald-700">CPD Hours Added</p>
              <p className="text-[10px] text-emerald-600">{earnedCpd} {earnedCpd === 1 ? "hour" : "hours"}</p>
            </div>
            <div className="bg-blue-50 rounded-xl p-2 sm:p-3">
              <BookOpen size={16} className="text-blue-600 mx-auto mb-1" />
              <p className="text-xs font-semibold text-blue-700">Progress Updated</p>
              <p className="text-[10px] text-blue-600">100% complete</p>
            </div>
            <div className="bg-violet-50 rounded-xl p-2 sm:p-3">
              <Clock size={16} className="text-violet-600 mx-auto mb-1" />
              <p className="text-xs font-semibold text-violet-700">Valid Until</p>
              <p className="text-[10px] text-violet-600">{validityLabel}</p>
            </div>
          </div>

          {/* Button */}
          <button
            onClick={handleDownload}
            disabled={downloading}
            className="h-11 px-8 text-sm font-semibold bg-blue-600 text-white rounded-xl hover:bg-blue-500 inline-flex items-center gap-2 transition-colors disabled:opacity-60 shadow-sm"
          >
            {downloading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
            {downloading ? "Generating PDF…" : "Download Certificate"}
          </button>
          <p className="text-xs text-slate-400 mt-3">
            Your certificate has been saved to your CPD record. You can re-download it anytime from CPD Hub.
          </p>
        </div>
      </div>
    </div>
  );
}
