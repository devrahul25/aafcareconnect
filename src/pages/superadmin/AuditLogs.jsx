import AuditLog from "@/components/admin/AuditLog";
import PageHeader from "@/components/ui/PageHeader";

export default function AuditLogs() {
  return (
    <div className="mx-auto max-w-[1440px] space-y-6 p-4 sm:p-6">
      <PageHeader title="Audit Logs" subtitle="Sign-ins, password changes and account events across every organisation" />
      <AuditLog showOrganisation />
    </div>
  );
}
