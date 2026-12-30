import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Clock, GraduationCap, Plus, ShieldCheck } from "lucide-react";
import { complianceApi } from "@/api/complianceApi";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { MonthlyBarsPanel } from "@/components/dashboard/Charts";
import { BarList, Panel } from "@/components/dashboard/Panels";
import { StatCard, StatGrid } from "@/components/dashboard/StatCard";
import { CertificateTable } from "@/components/dashboard/TrainingReports";
import PageHeader from "@/components/ui/PageHeader";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/components/ui/use-toast";
import { useAuth } from "@/lib/AuthContext";
import { HINTS } from "@/lib/training";
import { useDashboard } from "@/lib/useDashboard";

const INPUT = "h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 sm:text-sm";
const today = () => new Date().toISOString().slice(0, 10);

function Field({ label, hint, children }) {
  return (
    <label className="block text-sm font-semibold text-slate-800">
      <span className="mb-1.5 block">{label}</span>
      {children}
      {hint && <span className="mt-1 block font-normal text-slate-500">{hint}</span>}
    </label>
  );
}

/** Records a certificate somebody earned outside the platform. */
function AddCertificateDialog({ people, categories, onClose }) {
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: (values) => complianceApi.createCertificate(values),
    onSuccess: () => {
      for (const key of ["dashboard", "users", "cpd-certificates"]) queryClient.invalidateQueries({ queryKey: [key] });
      toast({ title: "Certificate added", description: "It now counts towards this person's CPD hours." });
      onClose();
    },
    onError: (err) => {
      const message = err.response?.data?.error;
      setError((typeof message === "string" ? message : message?.message) || "The certificate was not saved. Please check your connection and try again.");
    },
  });

  const submit = (e) => {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    if (values.expiry_date && values.expiry_date <= values.issue_date) {
      setError("The expiry date must be after the issue date.");
      return;
    }
    setError("");
    save.mutate({ ...values, title: values.title.trim(), provider: values.provider.trim(), expiry_date: values.expiry_date || null });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl bg-white sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add a certificate</DialogTitle>
          <DialogDescription>For training completed outside the platform. Certificates for courses here are added automatically.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Person">
            <select name="user_id" required defaultValue="" className={INPUT}>
              <option value="" disabled>Choose a person</option>
              {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <Field label="Certificate title"><input name="title" required maxLength={200} pattern=".*\S.*" className={INPUT} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Provider"><input name="provider" required maxLength={200} pattern=".*\S.*" className={INPUT} /></Field>
            <Field label="Training area">
              <input name="category" list="training-areas" maxLength={100} defaultValue="General" className={INPUT} />
              <datalist id="training-areas">{categories.map((c) => <option key={c} value={c} />)}</datalist>
            </Field>
            <Field label="Issue date"><input type="date" name="issue_date" required max={today()} defaultValue={today()} className={INPUT} /></Field>
            <Field label="Expiry date" hint="Leave empty if it does not expire"><input type="date" name="expiry_date" className={INPUT} /></Field>
          </div>
          <Field label="CPD hours"><input type="number" name="cpd_hours" min="0" max="500" step="0.5" defaultValue="0" required className={INPUT} /></Field>
          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-800">{error}</p>}
          <div className="flex justify-end gap-3 pt-1">
            <button type="button" onClick={onClose} className="h-11 rounded-xl border border-slate-200 px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
            <button type="submit" disabled={save.isPending} className="h-11 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-[background-color,transform] hover:bg-blue-700 active:scale-[0.97] disabled:opacity-60">
              {save.isPending ? "Saving…" : "Add certificate"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function CPDHub() {
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useState(false);
  const query = useDashboard("organization/current");
  const d = query.data;
  if (!d) return <DashboardShell query={query} />;

  const status = params.get("status") || "";
  const show = (s) => setParams(s ? { status: s } : {}, { replace: true });
  const inDate = d.certificates.total - d.certificates.expired;

  const hours = new Map();
  for (const c of d.certificate_list) hours.set(c.category, (hours.get(c.category) || 0) + c.cpd_hours);
  const totalHours = [...hours.values()].reduce((sum, h) => sum + h, 0);
  const areas = [...hours.entries()].sort((a, b) => b[1] - a[1]);

  return (
    <DashboardShell query={query}>
      <PageHeader
        title="CPD & Certificates"
        subtitle="Every certificate in your organisation and the learning hours behind it"
        actions={hasPermission("certificates", "create") && (
          <button type="button" onClick={() => setAdding(true)} className="flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-[background-color,transform] hover:bg-blue-700 active:scale-[0.97]">
            <Plus size={16} /> Add certificate
          </button>
        )}
      />
      <StatGrid>
        <StatCard label="In date" value={inDate} note={`${d.certificates.total} in total`} icon={CheckCircle2} tone="green" to="/cpd-certificates" hint="Certificates that have not expired, including those running out soon." />
        <StatCard label="Expiring soon" value={d.certificates.expiring} note="In the next 90 days" icon={Clock} tone={d.certificates.expiring ? "amber" : "slate"} to="/cpd-certificates?status=expiring" hint={HINTS.expiring} />
        <StatCard label="Expired" value={d.certificates.expired} note="Need renewing" icon={AlertTriangle} tone={d.certificates.expired ? "red" : "slate"} to="/cpd-certificates?status=expired" hint={HINTS.expired} />
        <StatCard label="CPD hours" value={d.cpd_hours} decimals={1} note="Everyone, all time" icon={GraduationCap} hint={HINTS.cpd} />
      </StatGrid>

      <CertificateTable certificates={d.certificate_list} exportName={`${d.organization.name} certificates`} status={status} onStatus={show} />

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
        <MonthlyBarsPanel
          title="Certificates running out"
          subtitle="Next 6 months"
          hint="How many certificates expire in each coming month, so you can plan renewals early."
          data={d.expiry_timeline}
          dataKey="expiring"
          name="Certificates"
          empty={{ title: "Nothing runs out soon", text: "No certificates expire in the next 6 months." }}
          className="lg:col-span-2"
        />
        <Panel title="Check a certificate" subtitle="See whether a certificate number is genuine">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const code = String(new FormData(e.currentTarget).get("code")).trim();
              if (code) navigate(`/verify/${encodeURIComponent(code)}`);
            }}
            className="space-y-3"
          >
            <Field label="Certificate number" hint="Printed at the bottom of the certificate"><input name="code" required placeholder="CERT-1A2B3C4D" className={INPUT} /></Field>
            <button type="submit" className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50">
              <ShieldCheck size={16} /> Check certificate
            </button>
          </form>
        </Panel>
      </div>

      <Panel title="CPD hours by training area" subtitle="Hours recorded on certificates">
        <BarList
          limit={12}
          items={areas.map(([label, h]) => ({ label, detail: `${Math.round(h * 10) / 10} hours`, percent: totalHours ? Math.round((h / totalHours) * 100) : 0 }))}
          empty={{ title: "No hours recorded yet", text: "Hours appear here when people earn certificates." }}
        />
      </Panel>

      {adding && <AddCertificateDialog people={d.people_list} categories={areas.map(([label]) => label)} onClose={() => setAdding(false)} />}
    </DashboardShell>
  );
}
