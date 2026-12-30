import React, { useState, useEffect } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import PageHeader from "@/components/ui/PageHeader";
import { Building2, Users, BookOpen, CheckCircle2, Award, PieChart, CreditCard, Settings, ChevronLeft } from "lucide-react";

import OrgStaff from "../orgadmin/Staff";
import OrgLearners from "../orgadmin/Learners";
import OrgCourses from "../orgadmin/OACourses";
import OrgSettings from "../orgadmin/OrganisationSettings";
import TrainingReports from "@/components/dashboard/TrainingReports";
import { formatDate } from "@/lib/training";
import { apiClient } from "@/api/apiClient";

const TABS = [
  { id: "overview", label: "Overview", icon: Building2 },
  { id: "staff", label: "Staff", icon: Users },
  { id: "learners", label: "Learners", icon: Users },
  { id: "courses", label: "Courses", icon: BookOpen },
  { id: "compliance", label: "Compliance", icon: CheckCircle2 },
  { id: "certificates", label: "Certificates", icon: Award },
  { id: "reports", label: "Reports", icon: PieChart },
  { id: "subscription", label: "Subscription", icon: CreditCard },
  { id: "settings", label: "Settings", icon: Settings },
];

function SubscriptionDetails({ subscription, metrics }) {
  if (!subscription) return <p className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">This organisation has no subscription yet.</p>;
  const words = (text) => text.charAt(0) + text.slice(1).toLowerCase().replace(/_/g, " ");
  return (
    <dl className="max-w-2xl divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white px-6 py-2 text-sm">
      {[
        ["Plan", words(subscription.plan)],
        ["Status", words(subscription.status)],
        ["Billing", words(subscription.billing_cycle)],
        ["Learners", `${metrics.people.learners} of ${subscription.max_learners}`],
        ["Staff", `${metrics.people.staff} of ${subscription.max_staff}`],
        ["Started", formatDate(subscription.start_date)],
        ["Renews", subscription.renewal_date ? formatDate(subscription.renewal_date) : "No date set"],
      ].map(([label, value]) => (
        <div key={label} className="flex justify-between gap-6 py-3">
          <dt className="text-slate-500">{label}</dt>
          <dd className="font-medium text-slate-900">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function OrganisationWorkspace() {
  const { orgId } = useParams();
  const [params, setParams] = useSearchParams();
  const activeTab = TABS.some((t) => t.id === params.get("tab")) ? params.get("tab") : "overview";
  const setActiveTab = (tab) => setParams({ tab }, { replace: true });
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchOrgMetrics = async () => {
      try {
        setLoading(true);
        const res = await apiClient.get(`/dashboard/organization/${orgId}`);
        setMetrics(res.data.data);
      } catch (err) {
        console.error("Failed to fetch organization metrics:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchOrgMetrics();
  }, [orgId]);

  const orgName = metrics?.organization?.name || (loading ? "Loading organisation..." : "Organisation could not be loaded");
  const subscriptionStatus = metrics?.organization?.subscriptions?.[0]?.status || "UNKNOWN";

  const renderTabContent = () => {
    if (loading) {
      return <div className="p-12 text-center text-slate-500">Loading organization data...</div>;
    }

    switch(activeTab) {
      case "overview":
        return <TrainingReports key={orgId} source={`organization/${orgId}`} embedded only="overview" />;
      case "compliance":
        return <TrainingReports key={orgId} source={`organization/${orgId}`} embedded only="people" />;
      case "certificates":
        return <TrainingReports key={orgId} source={`organization/${orgId}`} embedded only="certificates" />;
      case "reports":
        return <TrainingReports key={orgId} source={`organization/${orgId}`} embedded />;
      case "subscription":
        return <SubscriptionDetails subscription={metrics?.organization?.subscriptions?.[0]} metrics={metrics} />;
      case "staff":
        return <OrgStaff orgId={orgId} />;
      case "learners":
        return <OrgLearners orgId={orgId} />;
      case "courses":
        return <OrgCourses orgId={orgId} />;
      case "settings":
        return <OrgSettings orgId={orgId} />;
      default:
        return null;
    }
  };

  return (
    <div className="p-6 space-y-6 animate-fade-in max-w-[1440px] mx-auto">
      <div>
        <Link to="/superadmin/organisations" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-900 transition-colors mb-4">
          <ChevronLeft size={16} /> Back to Organisations
        </Link>
        <PageHeader 
          title={orgName} 
          subtitle="Everything about this organisation in one place"
          actions={
            <div className="flex items-center gap-2">
              <span className={`px-2.5 py-1 text-xs font-bold border rounded-md uppercase tracking-wider ${
                subscriptionStatus === 'ACTIVE' 
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                  : 'bg-red-50 text-red-700 border-red-200'
              }`}>
                {subscriptionStatus}
              </span>
            </div>
          }
        />
      </div>

      <div className="flex items-center gap-1 overflow-x-auto pb-2 border-b border-slate-200 no-scrollbar">
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-t-lg border-b-2 transition-colors whitespace-nowrap ${
              activeTab === tab.id 
                ? "border-blue-600 text-blue-700 bg-blue-50/50" 
                : "border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50"
            }`}
          >
            <tab.icon size={16} />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {renderTabContent()}
      </div>
    </div>
  );
}
