import React, { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  Shield,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Search,
  Award,
  Clock,
  Calendar,
  Building2,
  User,
  Loader2,
  ArrowLeft,
} from "lucide-react";
import { apiClient } from "@/api/apiClient";

export default function VerifyCertificate() {
  const { certNumber } = useParams();
  const navigate = useNavigate();

  const [lookupInput, setLookupInput] = useState(certNumber || "");
  const [cert, setCert] = useState(null);
  const [loading, setLoading] = useState(Boolean(certNumber));
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    const code = (certNumber || "").trim();
    setLookupInput(code);
    if (!code) {
      setCert(null);
      setNotFound(false);
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    async function fetchVerification() {
      setLoading(true);
      setNotFound(false);
      setCert(null);
      try {
        const res = await apiClient.get(`/cpd-certificates/verify/${encodeURIComponent(code)}`);
        if (!cancelled) {
          setCert(res.data?.data || null);
          setNotFound(!res.data?.data);
        }
      } catch {
        if (!cancelled) {
          setCert(null);
          setNotFound(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchVerification();
    return () => {
      cancelled = true;
    };
  }, [certNumber]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleaned = lookupInput.trim();
    if (!cleaned) return;
    navigate(`/verify/${encodeURIComponent(cleaned)}`);
  };

  const formatDate = (d) => {
    if (!d) return "No expiry";
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return String(d);
    return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  };

  const isExpired = cert?.status === "expired";
  const isExpiring = cert?.status === "expiring_soon";

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="bg-slate-900 text-white border-b border-white/10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-600 flex items-center justify-center font-bold text-xs">
              AAF
            </div>
            <div className="leading-tight">
              <p className="text-sm font-bold text-white">AAF CareConnect™</p>
              <p className="text-[11px] text-blue-300">Certificate Verification Portal</p>
            </div>
          </Link>
          <Link
            to="/login"
            className="text-xs font-semibold text-slate-300 hover:text-white inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft size={13} /> Platform Sign In
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-8 sm:py-12 space-y-6">
        {/* Search Box */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
              <Shield size={20} />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">Verify Training Certificate</h1>
              <p className="text-xs text-slate-500">
                Real-time authenticity check for AAF CareConnect™ training & CPD certificates
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                placeholder="Enter Certificate ID (e.g. ENR-CEA95BFD or CERT-XXXXXXXX)"
                className="w-full h-10 pl-10 pr-3 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:ring-2 focus:ring-blue-100 focus:border-blue-500 font-mono"
              />
            </div>
            <button
              type="submit"
              className="h-10 px-5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors whitespace-nowrap"
            >
              Verify
            </button>
          </form>
        </div>

        {/* Loading */}
        {loading && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-12 text-center">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-600">Verifying certificate record…</p>
          </div>
        )}

        {/* Verified Result */}
        {!loading && cert && (
          <div
            className={`bg-white rounded-2xl border-2 shadow-sm overflow-hidden ${
              isExpired
                ? "border-red-200"
                : isExpiring
                ? "border-amber-200"
                : "border-emerald-200"
            }`}
          >
            <div
              className={`px-6 py-3.5 flex items-center justify-between text-white ${
                isExpired
                  ? "bg-red-600"
                  : isExpiring
                  ? "bg-amber-500"
                  : "bg-emerald-600"
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-bold">
                {isExpired ? (
                  <XCircle size={18} />
                ) : isExpiring ? (
                  <AlertTriangle size={18} />
                ) : (
                  <CheckCircle2 size={18} />
                )}
                <span>
                  {isExpired
                    ? "Certificate Expired"
                    : isExpiring
                    ? "Certificate Valid — Expiring Soon"
                    : "Verified & Valid Certificate"}
                </span>
              </div>
              <span className="text-xs font-mono bg-white/20 px-2.5 py-0.5 rounded-full">
                {cert.certificate_number}
              </span>
            </div>

            <div className="p-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Training Course / Qualification
                  </p>
                  <h2 className="text-xl font-bold text-slate-900 mt-0.5">{cert.title}</h2>
                </div>
                {cert.organisation_logo && (
                  <img
                    src={cert.organisation_logo}
                    alt={cert.organisation_name}
                    className="h-12 max-w-[140px] object-contain flex-shrink-0"
                  />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-slate-50 rounded-xl p-3.5 flex items-center gap-3">
                  <User size={16} className="text-blue-600 flex-shrink-0" />
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Certificate Holder
                    </p>
                    <p className="text-sm font-bold text-slate-900">{cert.holder_name}</p>
                  </div>
                </div>

                <div className="bg-slate-50 rounded-xl p-3.5 flex items-center gap-3">
                  <Building2 size={16} className="text-blue-600 flex-shrink-0" />
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Organisation
                    </p>
                    <p className="text-sm font-bold text-slate-900">{cert.organisation_name}</p>
                  </div>
                </div>

                <div className="bg-slate-50 rounded-xl p-3.5 flex items-center gap-3">
                  <Calendar size={16} className="text-emerald-600 flex-shrink-0" />
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Issued Date
                    </p>
                    <p className="text-sm font-semibold text-slate-800">{formatDate(cert.issued_at)}</p>
                  </div>
                </div>

                <div className="bg-slate-50 rounded-xl p-3.5 flex items-center gap-3">
                  <Clock size={16} className={isExpired ? "text-red-600" : "text-slate-600"} />
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Valid Until
                    </p>
                    <p className={`text-sm font-semibold ${isExpired ? "text-red-600" : "text-slate-800"}`}>
                      {formatDate(cert.expires_at)}
                    </p>
                  </div>
                </div>

                <div className="bg-slate-50 rounded-xl p-3.5 flex items-center gap-3">
                  <Award size={16} className="text-violet-600 flex-shrink-0" />
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      CPD Hours
                    </p>
                    <p className="text-sm font-semibold text-slate-800">
                      {cert.cpd_hours} {cert.cpd_hours === 1 ? "Hour" : "Hours"}
                    </p>
                  </div>
                </div>

                <div className="bg-slate-50 rounded-xl p-3.5 flex items-center gap-3">
                  <Shield size={16} className="text-slate-600 flex-shrink-0" />
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Category & Level
                    </p>
                    <p className="text-sm font-semibold text-slate-800 capitalize">
                      {cert.category} · {String(cert.level || "Foundation").toLowerCase()}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Not Found */}
        {!loading && notFound && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center">
            <XCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
            <h2 className="text-base font-bold text-slate-900">Certificate Not Found</h2>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              No verified certificate record matched <span className="font-mono font-semibold text-slate-700">{certNumber}</span>. Please double-check the certificate number and try again.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
