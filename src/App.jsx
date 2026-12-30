import { Suspense } from "react";
import { lazyPage } from "@/lib/lazyPage";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as HotToaster } from "react-hot-toast";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClientInstance } from "@/lib/query-client";
import { BrowserRouter as Router, Route, Routes, Navigate } from "react-router-dom";
import PageNotFound from "./lib/PageNotFound";
import { AuthProvider, useAuth } from "@/lib/AuthContext";

import ScrollToTop from "./components/ScrollToTop";
import ProtectedRoute from "@/components/ProtectedRoute";
import PermissionRoute from "@/components/PermissionRoute";

// Layout
import AppLayout from "@/components/layout/AppLayout";

import { ErrorBoundary } from "@/components/ErrorBoundary";

import { SACourseBuilderErrorBoundary } from "@/components/SACourseBuilderErrorBoundary";

import ComingSoon, { NotificationsComingSoon } from "@/components/ComingSoon";

const PageLoading = () => (
  <div role="status" aria-label="Loading" className="fixed inset-0 flex items-center justify-center bg-slate-50">
    <div className="w-8 h-8 border-[3px] border-slate-200 border-t-blue-600 rounded-full animate-spin" />
  </div>
);

// Each page is its own download, so opening one does not wait for all the others
const Dashboard = lazyPage(() => import("@/pages/Dashboard"));
const CPDHub = lazyPage(() => import("@/pages/CPDHub"));
const CourseBuilder = lazyPage(() => import("@/pages/CourseBuilder"));
const Administration = lazyPage(() => import("@/pages/Administration"));
const CoursePlayer = lazyPage(() => import("@/pages/CoursePlayer"));
const ProfessionalPassport = lazyPage(() => import("@/pages/ProfessionalPassport"));
const ProPassport = lazyPage(() => import("@/pages/ProPassport"));
const ProPassportMember = lazyPage(() => import("@/pages/ProPassportMember"));
const ComplianceHub = lazyPage(() => import("@/pages/ComplianceHub"));
const VerifyCertificate = lazyPage(() => import("@/pages/VerifyCertificate"));
const SAOrganisations = lazyPage(() => import("@/pages/superadmin/Organisations"));
const SACreateOrganisation = lazyPage(() => import("@/pages/superadmin/CreateOrganisation"));
const SAOrganisationWorkspace = lazyPage(() => import("@/pages/superadmin/OrganisationWorkspace"));
const SAPlatformUsers = lazyPage(() => import("@/pages/superadmin/PlatformUsers"));
const SACourseLibrary = lazyPage(() => import("@/pages/superadmin/CourseLibrary"));
const SACourseBuilder = lazyPage(() => import("@/pages/superadmin/CourseBuilder/index"));
const SASubscriptions = lazyPage(() => import("@/pages/superadmin/Subscriptions"));
const SAReportsAnalytics = lazyPage(() => import("@/pages/superadmin/ReportsAnalytics"));
const SAAuditLogs = lazyPage(() => import("@/pages/superadmin/AuditLogs"));
const OALearners = lazyPage(() => import("@/pages/orgadmin/Learners"));
const OACreateLearner = lazyPage(() => import("@/pages/orgadmin/CreateLearner"));
const OAStaff = lazyPage(() => import("@/pages/orgadmin/Staff"));
const OAStaffProfile = lazyPage(() => import("@/pages/orgadmin/StaffProfile"));
const OAReports = lazyPage(() => import("@/pages/orgadmin/Reports"));
const OAOrganisationSettings = lazyPage(() => import("@/pages/orgadmin/OrganisationSettings"));
const OARolesPermissions = lazyPage(() => import("@/pages/orgadmin/RolesPermissions"));
const OACourses = lazyPage(() => import("@/pages/orgadmin/OACourses"));
const Team = lazyPage(() => import("@/pages/Team"));
const LearnerMyLearning = lazyPage(() => import("./pages/learner/MyLearning"));
const LearnerCertificates = lazyPage(() => import("./pages/learner/Certificates"));
const LearnerCPDRecord = lazyPage(() => import("./pages/learner/CPDRecord"));
const LearnerMyProfile = lazyPage(() => import("./pages/learner/MyProfile"));
const LandingPage = lazyPage(() => import("@/pages/LandingPage"));
const Login = lazyPage(() => import("@/pages/Login"));
const Register = lazyPage(() => import("@/pages/Register"));
const ForgotPassword = lazyPage(() => import("@/pages/ForgotPassword"));
const ResetPassword = lazyPage(() => import("@/pages/ResetPassword"));

const AuthenticatedApp = () => {
  const { isLoadingAuth } = useAuth();

  if (isLoadingAuth) {
    return <PageLoading />;
  }

  return (
    <Suspense fallback={<PageLoading />}>
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<Login />} />
      <Route path="/login/:portal" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/verify" element={<VerifyCertificate />} />
      <Route path="/verify/:certNumber" element={<VerifyCertificate />} />

      <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
        <Route path="/learning-hub/course/:courseId" element={<CoursePlayer />} />
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/learning-hub" element={<Navigate to="/learner/learning" replace />} />
          <Route path="/cpd-certificates" element={<PermissionRoute resource="certificates" action="read" staffOnly><CPDHub /></PermissionRoute>} />
          <Route path="/admin" element={<PermissionRoute resource="admin" action="manage"><Administration /></PermissionRoute>} />
          <Route path="/pro-passport" element={<PermissionRoute resource="compliance" action="read" staffOnly><ProPassport /></PermissionRoute>} />
          <Route path="/pro-passport/:memberId" element={<PermissionRoute resource="compliance" action="read" staffOnly><ProPassportMember /></PermissionRoute>} />
          <Route path="/professional-passport" element={<ProfessionalPassport />} />
          <Route path="/professional-passport/:memberId" element={<ProPassportMember />} />
          <Route path="/compliance-hub" element={<PermissionRoute resource="compliance" action="read" staffOnly><ComplianceHub /></PermissionRoute>} />
          
          {/* Org Admin Routes */}
          <Route path="/orgadmin/learners" element={<PermissionRoute resource="learners" action="read"><OALearners /></PermissionRoute>} />
          <Route path="/orgadmin/learners/create" element={<ErrorBoundary><PermissionRoute resource="learners" action="create"><OACreateLearner /></PermissionRoute></ErrorBoundary>} />
          <Route path="/orgadmin/staff" element={<PermissionRoute resource="users" action="read"><OAStaff /></PermissionRoute>} />
          <Route path="/orgadmin/staff/:id" element={<PermissionRoute resource="users" action="read"><OAStaffProfile /></PermissionRoute>} />
          <Route path="/orgadmin/courses" element={<PermissionRoute resource="courses" action="read"><OACourses /></PermissionRoute>} />
          <Route path="/orgadmin/reports" element={<PermissionRoute resource="reports" action="read"><OAReports /></PermissionRoute>} />
          <Route path="/orgadmin/settings" element={<PermissionRoute resource="organization" action="manage"><OAOrganisationSettings /></PermissionRoute>} />
          <Route path="/orgadmin/roles" element={<PermissionRoute resource="admin" action="manage"><OARolesPermissions /></PermissionRoute>} />
          <Route path="/orgadmin/notifications" element={<PermissionRoute><NotificationsComingSoon /></PermissionRoute>} />

          {/* Managers and trainers (Level 2+). Older addresses open the matching list. */}
          <Route path="/team" element={<ProtectedRoute requiredLevel={2}><Team /></ProtectedRoute>} />
          <Route path="/manager/certificates" element={<Navigate to="/team?tab=certificates" replace />} />
          <Route path="/manager/learners" element={<Navigate to="/team?tab=people" replace />} />
          <Route path="/manager/*" element={<Navigate to="/team" replace />} />
          <Route path="/trainer/courses" element={<Navigate to="/team?tab=courses" replace />} />
          <Route path="/trainer/*" element={<Navigate to="/team" replace />} />

          {/* Learner Routes (Level 1+) */}
          <Route path="/learner/learning" element={<ProtectedRoute requiredLevel={1}><LearnerMyLearning /></ProtectedRoute>} />
          <Route path="/learner/assessments" element={<Navigate to="/learner/learning" replace />} />
          <Route path="/learner/certificates" element={<ProtectedRoute requiredLevel={1}><LearnerCertificates /></ProtectedRoute>} />
          <Route path="/learner/cpd" element={<ProtectedRoute requiredLevel={1}><LearnerCPDRecord /></ProtectedRoute>} />
          <Route path="/learner/notifications" element={<ProtectedRoute requiredLevel={1}><NotificationsComingSoon /></ProtectedRoute>} />
          <Route path="/learner/profile" element={<ProtectedRoute requiredLevel={1}><LearnerMyProfile /></ProtectedRoute>} />

          {/* Super Admin Routes (Level 5) */}
          <Route path="/superadmin/organisations" element={<ProtectedRoute requiredLevel={5}><SAOrganisations /></ProtectedRoute>} />
          <Route path="/superadmin/organisations/create" element={<ProtectedRoute requiredLevel={5}><SACreateOrganisation /></ProtectedRoute>} />
          <Route path="/superadmin/organisations/:orgId/*" element={<ProtectedRoute requiredLevel={5}><SAOrganisationWorkspace /></ProtectedRoute>} />
          <Route path="/superadmin/users" element={<ProtectedRoute requiredLevel={5}><SAPlatformUsers /></ProtectedRoute>} />
          <Route path="/superadmin/course-library" element={<ProtectedRoute requiredLevel={5}><SACourseLibrary /></ProtectedRoute>} />
          <Route path="/superadmin/course-builder/:courseId" element={<ProtectedRoute requiredLevel={5}><SACourseBuilderErrorBoundary><SACourseBuilder /></SACourseBuilderErrorBoundary></ProtectedRoute>} />
          <Route path="/superadmin/subscriptions" element={<ProtectedRoute requiredLevel={5}><SASubscriptions /></ProtectedRoute>} />
          <Route path="/superadmin/reports" element={<ProtectedRoute requiredLevel={5}><SAReportsAnalytics /></ProtectedRoute>} />
          <Route path="/superadmin/audit-logs" element={<ProtectedRoute requiredLevel={5}><SAAuditLogs /></ProtectedRoute>} />
          <Route path="/superadmin/settings" element={<ProtectedRoute requiredLevel={5}><ComingSoon title="Platform Settings" text="Platform-wide settings for sign-in, security and emails will be added here. Nothing needs setting up for now." /></ProtectedRoute>} />
          <Route path="/superadmin/notifications" element={<ProtectedRoute requiredLevel={5}><NotificationsComingSoon /></ProtectedRoute>} />
        </Route>
      </Route>

      <Route path="*" element={<PageNotFound />} />
    </Routes>
    </Suspense>
  );
};

function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <ScrollToTop />
          <AuthenticatedApp />
        </Router>
        <Toaster />
        <HotToaster position="top-right" />
      </QueryClientProvider>
    </AuthProvider>
  );
}

export default App;