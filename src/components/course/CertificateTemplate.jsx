import React, { useId, useState, useEffect } from "react";
import QRCode from "qrcode";

export function formatCertDate(d) {
  if (!d) {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, "0");
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const yyyy = now.getFullYear();
    return `${dd}.${mm}.${yyyy}`;
  }
  const dateObj = new Date(d);
  if (isNaN(dateObj.getTime())) return String(d);
  const dd = String(dateObj.getDate()).padStart(2, "0");
  const mm = String(dateObj.getMonth() + 1).padStart(2, "0");
  const yyyy = dateObj.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

export function addMonthsSafely(baseDate, months) {
  const result = new Date(baseDate.getTime());
  const targetDay = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + months);
  const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(targetDay, lastDay));
  return result;
}

export function resolveValidityMonths(expiryMonths) {
  if (expiryMonths === null || expiryMonths === undefined || expiryMonths === "") return 12;
  const parsed = Math.trunc(Number(expiryMonths));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 12;
}

export function computeCertificateExpiry(issueDate, expiryMonths) {
  if (!issueDate) return null;
  const base = new Date(issueDate);
  if (isNaN(base.getTime())) return null;
  const months = resolveValidityMonths(expiryMonths);
  if (months <= 0) return null;
  return addMonthsSafely(base, months);
}

export default function CertificateTemplate({
  learnerName = "Learner",
  courseTitle = "Training Course",
  organisationName = "AAF CareConnect",
  organisationLogo = null,
  issueDate = null,
  expiryDate = null,
  level = "Foundation",
  category = "General",
  cpdHours = 0,
  certNumber = "AAF-ORG-2026-001245",
  issuerName = "Alex Carter",
  authorisedName = "R. Morgan",
  scale = 1,
  id = "printable-certificate",
}) {
  const rawUid = useId();
  const gradId = `goldGrad-${rawUid.replace(/:/g, "")}`;
  const [logoFailed, setLogoFailed] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState("");

  useEffect(() => {
    setLogoFailed(false);
  }, [organisationLogo]);

  const verifyOrigin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "https://aafcareconnect.com";
  const verifyPath = `/verify/${encodeURIComponent(certNumber || "")}`;
  const verifyFullUrl = `${verifyOrigin}${verifyPath}`;

  useEffect(() => {
    let cancelled = false;
    if (!certNumber) return undefined;
    QRCode.toDataURL(verifyFullUrl, {
      width: 140,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#0A2540", light: "#FFFFFF" },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl("");
      });
    return () => {
      cancelled = true;
    };
  }, [certNumber, verifyFullUrl]);

  const formattedDate = formatCertDate(issueDate);
  const formattedExpiry = expiryDate ? formatCertDate(expiryDate) : null;
  const numericHours = typeof cpdHours === "number" ? cpdHours : parseFloat(String(cpdHours || "0"));
  const formattedDuration = !isNaN(numericHours)
    ? `${numericHours} ${numericHours === 1 ? "Hour" : "Hours"}`
    : String(cpdHours || "0 Hours");

  const titleLen = (courseTitle || "").length;
  const courseTitleSize = titleLen > 45 ? "21px" : titleLen > 30 ? "24px" : "28px";
  const nameLen = (learnerName || "").length;
  const learnerNameSize = nameLen > 28 ? "38px" : "46px";

  const orgInitials = (organisationName || "AAF")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("") || "AC";

  return (
    <div
      id={id}
      className="relative bg-[#FCFBF7] text-[#0A2540] overflow-hidden select-none font-serif"
      style={{
        width: "1050px",
        height: "742px",
        minWidth: "1050px",
        minHeight: "742px",
        transform: scale !== 1 ? `scale(${scale})` : undefined,
        transformOrigin: "top center",
        boxSizing: "border-box",
      }}
    >
      {/* Decorative Botanical Watermarks */}
      <svg
        className="absolute -left-10 top-1/4 w-72 h-72 opacity-[0.035] pointer-events-none text-[#0A2540]"
        viewBox="0 0 200 200"
        fill="currentColor"
      >
        <path d="M40,100 C40,40 100,40 160,20 C140,80 140,140 80,160 C60,140 40,120 40,100 Z" />
        <path d="M10,80 C30,30 80,20 130,10 C110,60 100,110 50,130 C30,110 10,95 10,80 Z" />
      </svg>
      <svg
        className="absolute -right-10 top-1/4 w-72 h-72 opacity-[0.035] pointer-events-none text-[#0A2540] transform scale-x-[-1]"
        viewBox="0 0 200 200"
        fill="currentColor"
      >
        <path d="M40,100 C40,40 100,40 160,20 C140,80 140,140 80,160 C60,140 40,120 40,100 Z" />
        <path d="M10,80 C30,30 80,20 130,10 C110,60 100,110 50,130 C30,110 10,95 10,80 Z" />
      </svg>

      {/* Outer Navy Border with Ornate Geometry */}
      <div className="absolute inset-[14px] border-[2.5px] border-[#0A2540] pointer-events-none">
        {/* Inner Thin Gold Accent Border */}
        <div className="absolute inset-[4px] border-[1px] border-[#C5A059]/70 pointer-events-none" />
      </div>

      {/* Ornate Corner Elements */}
      <svg className="absolute top-[10px] left-[10px] w-16 h-16 text-[#0A2540] pointer-events-none" viewBox="0 0 60 60" fill="none" stroke="currentColor">
        <path d="M4,30 L4,4 L30,4" strokeWidth="3" />
        <path d="M8,26 L8,8 L26,8" strokeWidth="1" stroke="#C5A059" />
        <circle cx="14" cy="14" r="3" fill="#C5A059" />
        <path d="M4,4 L14,14" strokeWidth="1.5" />
      </svg>

      <svg className="absolute top-[10px] right-[10px] w-16 h-16 text-[#0A2540] pointer-events-none transform scale-x-[-1]" viewBox="0 0 60 60" fill="none" stroke="currentColor">
        <path d="M4,30 L4,4 L30,4" strokeWidth="3" />
        <path d="M8,26 L8,8 L26,8" strokeWidth="1" stroke="#C5A059" />
        <circle cx="14" cy="14" r="3" fill="#C5A059" />
        <path d="M4,4 L14,14" strokeWidth="1.5" />
      </svg>

      <svg className="absolute bottom-[10px] left-[10px] w-16 h-16 text-[#0A2540] pointer-events-none transform scale-y-[-1]" viewBox="0 0 60 60" fill="none" stroke="currentColor">
        <path d="M4,30 L4,4 L30,4" strokeWidth="3" />
        <path d="M8,26 L8,8 L26,8" strokeWidth="1" stroke="#C5A059" />
        <circle cx="14" cy="14" r="3" fill="#C5A059" />
        <path d="M4,4 L14,14" strokeWidth="1.5" />
      </svg>

      <svg className="absolute bottom-[10px] right-[10px] w-16 h-16 text-[#0A2540] pointer-events-none transform scale-[-1]" viewBox="0 0 60 60" fill="none" stroke="currentColor">
        <path d="M4,30 L4,4 L30,4" strokeWidth="3" />
        <path d="M8,26 L8,8 L26,8" strokeWidth="1" stroke="#C5A059" />
        <circle cx="14" cy="14" r="3" fill="#C5A059" />
        <path d="M4,4 L14,14" strokeWidth="1.5" />
      </svg>

      {/* Bottom Corner Navy & Gold Ribbon Waves (hugging bottom corners cleanly) */}
      <svg className="absolute bottom-[14px] left-[14px] w-44 h-24 pointer-events-none z-0" viewBox="0 0 200 120" fill="none">
        <path d="M0,120 L0,28 Q42,74 115,90 Q158,98 192,120 Z" fill="#0A2540" />
        <path d="M0,22 Q46,70 118,86 Q162,95 198,120" stroke="#D4AF37" strokeWidth="3" fill="none" />
        <path d="M0,44 Q38,84 102,98 Q142,106 174,120" stroke="#C5A059" strokeWidth="1.5" strokeDasharray="3 3" fill="none" />
      </svg>

      <svg className="absolute bottom-[14px] right-[14px] w-44 h-24 pointer-events-none z-0 transform scale-x-[-1]" viewBox="0 0 200 120" fill="none">
        <path d="M0,120 L0,28 Q42,74 115,90 Q158,98 192,120 Z" fill="#0A2540" />
        <path d="M0,22 Q46,70 118,86 Q162,95 198,120" stroke="#D4AF37" strokeWidth="3" fill="none" />
        <path d="M0,44 Q38,84 102,98 Q142,106 174,120" stroke="#C5A059" strokeWidth="1.5" strokeDasharray="3 3" fill="none" />
      </svg>

      {/* Inner Certificate Content Container */}
      <div
        className="relative z-10 px-12 pt-7 pb-7 flex flex-col justify-between h-full"
        style={{ boxSizing: "border-box" }}
      >
        {/* TOP HEADER ROW */}
        <div className="flex items-center justify-between gap-4">
          {/* Top Left: Organisation Logo or Crest */}
          <div className="w-[180px] h-[58px] flex items-center justify-start">
            {organisationLogo && !logoFailed ? (
              <img
                src={organisationLogo}
                alt={organisationName}
                crossOrigin="anonymous"
                onError={() => setLogoFailed(true)}
                className="max-h-[54px] max-w-[170px] object-contain"
              />
            ) : (
              <div className="flex items-center gap-2.5 bg-white/80 border border-[#C5A059]/60 rounded-lg px-3 py-1.5">
                <div className="w-8 h-8 rounded-md bg-[#0A2540] text-[#FCFBF7] flex items-center justify-center font-sans font-bold text-xs tracking-wider">
                  {orgInitials}
                </div>
                <div className="text-left font-sans">
                  <p className="text-[10px] font-bold text-[#0A2540] leading-tight max-w-[115px]">
                    {organisationName}
                  </p>
                  <p className="text-[8px] uppercase tracking-wider text-[#C5A059] font-semibold">
                    Approved Provider
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Top Center: AAF CareConnect Platform Title */}
          <div className="flex-1 text-center">
            <h1
              className="text-[30px] font-bold text-[#0A2540] tracking-wide uppercase leading-none font-sans"
              style={{ fontFamily: "'Montserrat', sans-serif" }}
            >
              AAF CareConnect<span className="text-[16px] align-top">™</span>
            </h1>
            <div className="flex items-center justify-center gap-2 mt-1.5">
              <span className="h-[1px] w-12 bg-[#C5A059]" />
              <p
                className="text-[11px] tracking-[0.22em] text-[#0A2540] font-sans font-medium"
                style={{ fontFamily: "'Montserrat', sans-serif" }}
              >
                Training & Compliance Platform
              </p>
              <span className="h-[1px] w-12 bg-[#C5A059]" />
            </div>
          </div>

          {/* Top Right: Learning Motto Block */}
          <div className="w-[180px] text-right font-sans">
            <div className="border-l-2 border-[#C5A059] pl-2.5 inline-block text-left">
              <p className="text-[9px] font-bold text-[#4A5568] tracking-[0.16em] uppercase leading-tight">
                LEARNING
              </p>
              <p className="text-[9px] font-bold text-[#4A5568] tracking-[0.16em] uppercase leading-tight">
                SUPPORTING
              </p>
              <p className="text-[9px] font-bold text-[#4A5568] tracking-[0.16em] uppercase leading-tight">
                SAFER TOMORROWS
              </p>
            </div>
            <p className="text-[7.5px] font-medium text-[#718096] tracking-[0.12em] uppercase mt-1">
              PEOPLE · PRACTICE · POSITIVE CHANGE
            </p>
          </div>
        </div>

        {/* MAIN CERTIFICATE TITLE & RECIPIENT */}
        <div className="text-center my-auto py-1">
          <h2
            className="text-[42px] text-[#0A2540] font-bold tracking-tight leading-none"
            style={{ fontFamily: "'Cinzel', serif" }}
          >
            Certificate <span className="italic font-serif font-normal text-[39px]">of</span> Completion
          </h2>

          {/* Centered Botanical Gold Flourish Accent */}
          <div className="flex items-center justify-center gap-2 my-2">
            <svg className="w-24 h-4 text-[#C5A059]" viewBox="0 0 100 16" fill="currentColor">
              <path d="M50,8 C40,4 30,1 10,8 C30,10 40,12 50,8 Z" />
              <circle cx="50" cy="8" r="2.5" />
              <path d="M50,8 C60,4 70,1 90,8 C70,10 60,12 50,8 Z" />
            </svg>
          </div>

          <p className="text-[14px] text-[#4A5568] italic font-serif">
            This is to certify that
          </p>

          {/* Learner Name */}
          <div className="inline-block relative my-1">
            <h3
              className="text-[#0A2540] font-normal leading-tight px-8"
              style={{
                fontSize: learnerNameSize,
                fontFamily: "'Playfair Display', Georgia, serif",
                fontStyle: "italic",
              }}
            >
              {learnerName}
            </h3>
            <div className="w-full h-[1.5px] bg-[#C5A059]/80 mt-0.5" />
          </div>

          <p className="text-[13.5px] text-[#4A5568] font-serif mt-1.5">
            has successfully completed the training course
          </p>

          {/* Course Title */}
          <h4
            className="font-bold text-[#0A2540] tracking-tight mt-1 mb-0.5 px-6 leading-snug"
            style={{
              fontSize: courseTitleSize,
              fontFamily: "'Cinzel', 'Playfair Display', serif",
            }}
          >
            {courseTitle}
          </h4>

          {/* Slogan with Gold Rules */}
          <div className="flex items-center justify-center gap-3 mt-1.5 mb-2">
            <span className="h-[1px] w-14 bg-[#C5A059]" />
            <p
              className="text-[9.5px] tracking-[0.25em] text-[#C5A059] font-sans font-bold uppercase"
              style={{ fontFamily: "'Montserrat', sans-serif" }}
            >
              SAFER CHILDREN · BRIGHTER FUTURES
            </p>
            <span className="h-[1px] w-14 bg-[#C5A059]" />
          </div>

          {/* METADATA GRID BOX (2 rows x 3 columns) */}
          <div className="max-w-[780px] mx-auto border border-[#C5A059] rounded-xl px-4 py-2.5 bg-white/80 mt-2">
            <div className="grid grid-cols-3 divide-x divide-[#C5A059]/50 text-left font-sans text-[11px]">
              {/* Column 1: Organisation & Level */}
              <div className="px-4 space-y-1.5">
                <div>
                  <span className="text-[#718096] text-[10px] block font-medium">Organisation:</span>
                  <span className="font-bold text-[#0A2540] leading-snug block break-words">{organisationName}</span>
                </div>
                <div>
                  <span className="text-[#718096] text-[10px] block font-medium">Level:</span>
                  <span className="font-bold text-[#0A2540] block capitalize">{String(level || "Foundation").toLowerCase()}</span>
                </div>
              </div>

              {/* Column 2: Date, Valid Until & CPD Duration */}
              <div className="px-4 space-y-1.5">
                <div className={formattedExpiry ? "grid grid-cols-2 gap-2" : ""}>
                  <div>
                    <span className="text-[#718096] text-[10px] block font-medium">Date:</span>
                    <span className="font-bold text-[#0A2540] block">{formattedDate}</span>
                  </div>
                  {formattedExpiry && (
                    <div>
                      <span className="text-[#718096] text-[10px] block font-medium">Valid Until:</span>
                      <span className="font-bold text-[#0A2540] block">{formattedExpiry}</span>
                    </div>
                  )}
                </div>
                <div>
                  <span className="text-[#718096] text-[10px] block font-medium">CPD Duration:</span>
                  <span className="font-bold text-[#0A2540] block">{formattedDuration}</span>
                </div>
              </div>

              {/* Column 3: Category & Certificate No */}
              <div className="px-4 space-y-1.5">
                <div>
                  <span className="text-[#718096] text-[10px] block font-medium">Category:</span>
                  <span className="font-bold text-[#0A2540] block">{category}</span>
                </div>
                <div>
                  <span className="text-[#718096] text-[10px] block font-medium">Certificate No.:</span>
                  <span className="font-bold text-[#0A2540] font-mono text-[10.5px] block">{certNumber}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* SIGNATURES & GOLD EMBOSSED SEAL ROW */}
        <div className="grid grid-cols-3 items-end pt-1 pb-1 relative">
          {/* Left Signature */}
          <div className="text-center font-sans">
            <p
              className="text-[24px] text-[#0A2540] italic mb-0.5 font-serif"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              {issuerName}
            </p>
            <div className="w-44 h-[1px] bg-[#0A2540]/60 mx-auto mb-1" />
            <p className="text-[10px] text-[#718096] font-medium leading-tight">Issued by</p>
            <p className="text-[11.5px] text-[#0A2540] font-bold leading-tight font-sans">AAF CareConnect™</p>
          </div>

          {/* Center: Gold Embossed Seal (html2canvas-safe vector geometry) */}
          <div className="flex justify-center -mt-4">
            <div className="relative w-24 h-24 flex items-center justify-center">
              <svg className="w-24 h-24" viewBox="0 0 100 100">
                <defs>
                  <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FBF5B7" />
                    <stop offset="28%" stopColor="#D4AF37" />
                    <stop offset="55%" stopColor="#AA771C" />
                    <stop offset="80%" stopColor="#D4AF37" />
                    <stop offset="100%" stopColor="#FDF0A6" />
                  </linearGradient>
                </defs>
                <circle cx="50" cy="50" r="46" fill={`url(#${gradId})`} stroke="#9A721C" strokeWidth="1.5" />
                <circle cx="50" cy="50" r="40" fill="none" stroke="#FAF0CA" strokeWidth="1.2" strokeDasharray="2.5 2.5" />
                <circle cx="50" cy="50" r="31" fill="none" stroke="#6E4E12" strokeWidth="0.9" strokeOpacity="0.65" />
              </svg>

              {/* Center Emblem: Laurel Crest + CPD Verified Label */}
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <svg className="w-8 h-8 text-[#5B4012]" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2C8 6 6 12 12 17C18 12 16 6 12 2Z" />
                  <path d="M12 17C10 14 7 11 4 10C5 14 8 18 12 21C16 18 19 14 20 10C17 11 14 14 12 17Z" opacity="0.88" />
                </svg>
                <span className="text-[6.5px] font-sans font-extrabold uppercase tracking-[0.18em] text-[#4A320A] -mt-0.5">
                  CERTIFIED
                </span>
              </div>
            </div>
          </div>

          {/* Right Signature */}
          <div className="text-center font-sans">
            <p
              className="text-[24px] text-[#0A2540] italic mb-0.5 font-serif"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              {authorisedName}
            </p>
            <div className="w-44 h-[1px] bg-[#0A2540]/60 mx-auto mb-1" />
            <p className="text-[10px] text-[#718096] font-medium leading-tight">Authorised by</p>
            <p className="text-[11.5px] text-[#0A2540] font-bold leading-tight font-sans">Training Lead</p>
          </div>
        </div>

        {/* BOTTOM VERIFICATION & FOOTER ROW */}
        <div className="flex items-end justify-between font-sans text-[10px] pt-1 px-8">
          {/* Bottom Left: QR Code & Verification */}
          <div className="flex items-center gap-2.5 bg-[#FCFBF7]/90 px-2 py-1 rounded">
            <div className="w-12 h-12 bg-white p-0.5 rounded border border-slate-300 flex-shrink-0 flex items-center justify-center">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR verify ${certNumber}`}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="w-full h-full bg-slate-100 rounded-sm" />
              )}
            </div>
            <div>
              <p className="font-bold text-[#0A2540] text-[9.5px]">Certificate Verification</p>
              <p className="text-[#718096] text-[8.5px] font-mono">
                aafcareconnect.com/verify/{certNumber}
              </p>
            </div>
          </div>

          {/* Bottom Center: Motto */}
          <div className="text-center pb-1">
            <p className="text-[9px] font-bold tracking-[0.22em] text-[#718096] uppercase">
              LEARN · COMPLY · MAKE A DIFFERENCE
            </p>
          </div>

          {/* Bottom Right: Competent Carers */}
          <div className="text-right border-l-2 border-[#C5A059] pl-2 pb-1 bg-[#FCFBF7]/90 pr-2 rounded">
            <p className="text-[8.5px] font-bold text-[#4A5568] tracking-[0.15em] uppercase">
              COMPETENT CARERS
            </p>
            <p className="text-[8.5px] font-bold text-[#4A5568] tracking-[0.15em] uppercase">
              STRONGER COMMUNITIES
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
