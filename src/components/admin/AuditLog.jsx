import { useState } from "react";
import { Loader2 } from "lucide-react";
import DataTable, { Pager } from "@/components/dashboard/DataTable";
import { formatDateTime } from "@/lib/training";
import { useDashboard } from "@/lib/useDashboard";

const words = (type) => {
  const text = type.replace(/_/g, " ").toLowerCase().replace("otp", "one-time code");
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** Sign-in and account events. Organisation admins see their own organisation; super admins see all. */
export default function AuditLog({ userId, showOrganisation = false }) {
  const [page, setPage] = useState(1);
  const [type, setType] = useState("");
  const query = useDashboard(
    "audit-logs",
    { page, limit: 100, ...(type ? { event_type: type } : {}), ...(userId ? { user_id: userId } : {}) },
    { placeholderData: (previous) => previous }
  );

  if (query.isPending) return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-slate-400" /></div>;
  if (!query.data) return <p className="py-12 text-center text-sm text-slate-600">The audit log could not be loaded. Please refresh the page to try again.</p>;

  const columns = [
    { label: "When", value: (l) => l.created_at, exportValue: (l) => formatDateTime(l.created_at), render: (l) => <span className="whitespace-nowrap">{formatDateTime(l.created_at)}</span> },
    { label: "What happened", value: (l) => words(l.event_type), render: (l) => <span className="block"><span className="block font-semibold text-slate-900">{words(l.event_type)}</span>{l.description && <span className="text-slate-500">{l.description}</span>}</span> },
    { label: "Details", value: (l) => l.description, exportOnly: true },
    ...(userId ? [] : [{ label: "Person", value: (l) => l.user?.full_name || l.user?.email || "Not recorded" }]),
    ...(showOrganisation ? [{ label: "Organisation", value: (l) => l.organization?.name || "—" }] : []),
    { label: "IP address", value: (l) => l.ip_address },
  ];

  return (
    <div className="space-y-3">
      <DataTable
        columns={columns}
        rows={query.data.logs}
        searchLabel="Search this page"
        exportName="Audit log"
        empty="No sign-in or account events recorded yet."
        filter={
          <select
            aria-label="Type of event"
            value={type}
            onChange={(e) => { setType(e.target.value); setPage(1); }}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-base text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 sm:text-sm"
          >
            <option value="">All events</option>
            {query.data.event_types.map((t) => <option key={t} value={t}>{words(t)}</option>)}
          </select>
        }
      />
      {query.data.pages > 1 && <p className="text-right text-sm text-slate-500">{query.data.total} events in total. Older events are on the next pages.</p>}
      <Pager page={query.data.page} pages={query.data.pages} onChange={setPage} />
    </div>
  );
}
