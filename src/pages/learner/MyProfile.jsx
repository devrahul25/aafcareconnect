import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Building2, Briefcase, Lock, Mail, User } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import { apiClient } from "@/api/apiClient";
import { useAuth } from "@/lib/AuthContext";

export default function MyProfile() {
  const { user } = useAuth();
  const { data: organisation } = useQuery({
    queryKey: ['organization', user?.organization_id],
    queryFn: () => apiClient.get(`/organizations/${user?.organization_id}`).then(res => res.data),
    enabled: !!user?.organization_id,
  });

  const name = user?.full_name || "Your name";
  const role = (user?.role || "learner").replace(/_/g, " ");
  const details = [
    { icon: User, label: "Name", value: name },
    { icon: Mail, label: "Email address", value: user?.email || "Not recorded" },
    { icon: Building2, label: "Organisation", value: organisation?.data?.name || "Not recorded" },
    { icon: Briefcase, label: "Role", value: role.charAt(0).toUpperCase() + role.slice(1) },
  ];

  return (
    <div className="p-6 space-y-6 animate-fade-in max-w-[800px] mx-auto">
      <PageHeader title="My Profile" subtitle="The details your organisation holds for your account" />

      <div className="card p-6">
        <dl className="divide-y divide-slate-100">
          {details.map(({ icon: Icon, label, value }) => (
            <div key={label} className="flex items-center gap-4 py-4 first:pt-0">
              <Icon size={18} className="text-slate-400 flex-shrink-0" />
              <div className="min-w-0">
                <dt className="text-xs text-slate-500">{label}</dt>
                <dd className="text-sm font-semibold text-slate-900 break-words">{value}</dd>
              </div>
            </div>
          ))}
        </dl>
        <p className="text-sm text-slate-500 pt-4 border-t border-slate-100">
          Something wrong? Ask your organisation&apos;s administrator to correct it.
        </p>
      </div>

      <Link
        to="/forgot-password"
        className="inline-flex items-center gap-2 h-10 px-5 text-sm font-semibold bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 transition-colors"
      >
        <Lock size={16} /> Change password
      </Link>
    </div>
  );
}
