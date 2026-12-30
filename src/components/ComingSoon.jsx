import { Link } from "react-router-dom";
import { Clock } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";

/** For parts of the platform that are planned but do not store anything yet. */
export default function ComingSoon({ title, text, link = { to: "/dashboard", label: "Go to my dashboard" } }) {
  return (
    <div className="mx-auto max-w-[1440px] space-y-6 p-4 sm:p-6">
      <PageHeader title={title} />
      <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700"><Clock size={22} /></span>
        <h2 className="mt-4 font-heading text-lg font-bold text-slate-900">Coming soon</h2>
        <p className="mt-1 max-w-md text-sm leading-relaxed text-slate-600">{text}</p>
        <Link to={link.to} className="mt-6 inline-flex h-11 items-center rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-[background-color,transform] hover:bg-blue-700 active:scale-[0.97]">
          {link.label}
        </Link>
      </div>
    </div>
  );
}

export const NotificationsComingSoon = () => (
  <ComingSoon
    title="Notifications"
    text="Messages and alerts will appear here. Until then, “What to do next” on your dashboard shows everything that needs your attention."
  />
);
