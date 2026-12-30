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

import Dashboard from "@/pages/Dashboard";
import LearningHub from "@/pages/LearningHub";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import CPDHub from "@/pages/CPDHub";
import CourseBuilder from "@/pages/CourseBuilder";
import Administration from "@/pages/Administration";
import CoursePlayer from "@/pages/CoursePlayer";
import ProfessionalPassport from "@/pages/ProfessionalPassport";
import ProPassport from "@/pages/ProPassport";
import ProPassportMember from "@/pages/ProPassportMember";
import ComplianceHub from "@/pages/ComplianceHub";
import VerifyCertificate from "@/pages/VerifyCertificate";

// Super Admin Pages
import SAOrganisations from "@/pages/superadmin/Organisations";
import SACreateOrganisation from "@/pages/superadmin/CreateOrganisation";
import SAOrganisationWorkspace from "@/pages/superadmin/OrganisationWorkspace";
import SAPlatformUsers from "@/pages/superadmin/PlatformUsers";
import SACourseLibrary from "@/pages/superadmin/CourseLibrary";
import SACourseBuilder from "@/pages/superadmin/CourseBuilder/index";
import { SACourseBuilderErrorBoundary } from "@/components/SACourseBuilderErrorBoundary";
import SASubscriptions from "@/pages/superadmin/Subscriptions";
import SAReportsAnalytics from "@/pages/superadmin/ReportsAnalytics";
import SAAuditLogs from "@/pages/superadmin/AuditLogs";
import SAPlatformSettings from "@/pages/superadmin/PlatformSettings";
import SANotifications from "@/pages/superadmin/Notifications";

// Org Admin Pages
import OALearners from "@/pages/orgadmin/Learners";
import OACreateLearner from "@/pages/orgadmin/CreateLearner";
import OAStaff from "@/pages/orgadmin/Staff";
import OAStaffProfile from "@/pages/orgadmin/StaffProfile";
import OAReports from "@/pages/orgadmin/Reports";
import OAOrganisationSettings from "@/pages/orgadmin/OrganisationSettings";
import OANotifications from "@/pages/orgadmin/Notifications";
import OARolesPermissions from "@/pages/orgadmin/RolesPermissions";
import OACourses from "@/pages/orgadmin/OACourses";

// Manager Pages
import MgrLearners from "./pages/manager/MyLearners";
import MgrProgress from "./pages/manager/LearningProgress";
import MgrAssignments from "./pages/manager/CourseAssignments";
import MgrCompliance from "./pages/manager/ComplianceHub";
import MgrCertificates from "./pages/manager/Certificates";
import MgrDocuments from "./pages/manager/Documents";
import MgrReports from "./pages/manager/Reports";
import MgrNotifications from "./pages/manager/Notifications";

// Trainer Pages
import TrainerCourses from "./pages/trainer/MyCourses";
import TrainerLessons from "./pages/trainer/Lessons";
import TrainerQuizzes from "./pages/trainer/QuizzesAssessments";
import TrainerAnalytics from "./pages/trainer/CourseAnalytics";
import TrainerResources from "./pages/trainer/Resources";
import TrainerDrafts from "./pages/trainer/DraftCourses";
import TrainerPublished from "./pages/trainer/PublishedCourses";
import TrainerNotifications from "./pages/trainer/Notifications";

// Learner Pages
import LearnerMyLearning from "./pages/learner/MyLearning";
import LearnerAssessments from "./pages/learner/Assessments";
import LearnerCertificates from "./pages/learner/Certificates";
import LearnerCPDRecord from "./pages/learner/CPDRecord";
import LearnerNotifications from "./pages/learner/Notifications";
import LearnerMyProfile from "./pages/learner/MyProfile";

// Auth & public pages
import LandingPage from "@/pages/LandingPage";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import ForgotPassword from "@/pages/ForgotPassword";
import ResetPassword from "@/pages/ResetPassword";

const AuthenticatedApp = () => {
  const { isLoadingAuth } = useAuth();

  if (isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-slate-50">
        <div className="w-8 h-8 border-[3px] border-slate-200 border-t-blue-600 rounded-full animate-spin" />
      </div>
    );
  }

  return (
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
          <Route path="/learning-hub" element={<LearningHub />} />
          <Route path="/cpd-certificates" element={<PermissionRoute resource="certificates" action="read"><CPDHub /></PermissionRoute>} />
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
          <Route path="/orgadmin/notifications" element={<PermissionRoute><OANotifications /></PermissionRoute>} />

          {/* Manager / Supervisor Routes (Level 3+) */}
          <Route path="/manager/learners" element={<ProtectedRoute requiredLevel={3}><MgrLearners /></ProtectedRoute>} />
          <Route path="/manager/progress" element={<ProtectedRoute requiredLevel={3}><MgrProgress /></ProtectedRoute>} />
          <Route path="/manager/assignments" element={<ProtectedRoute requiredLevel={3}><MgrAssignments /></ProtectedRoute>} />
          <Route path="/manager/compliance" element={<ProtectedRoute requiredLevel={3}><MgrCompliance /></ProtectedRoute>} />
          <Route path="/manager/certificates" element={<ProtectedRoute requiredLevel={3}><MgrCertificates /></ProtectedRoute>} />
          <Route path="/manager/documents" element={<ProtectedRoute requiredLevel={3}><MgrDocuments /></ProtectedRoute>} />
          <Route path="/manager/reports" element={<ProtectedRoute requiredLevel={3}><MgrReports /></ProtectedRoute>} />
          <Route path="/manager/notifications" element={<ProtectedRoute requiredLevel={3}><MgrNotifications /></ProtectedRoute>} />

          {/* Trainer Routes (Level 2+) */}
          <Route path="/trainer/courses" element={<ProtectedRoute requiredLevel={2}><TrainerCourses /></ProtectedRoute>} />
          <Route path="/trainer/lessons" element={<ProtectedRoute requiredLevel={2}><TrainerLessons /></ProtectedRoute>} />
          <Route path="/trainer/quizzes" element={<ProtectedRoute requiredLevel={2}><TrainerQuizzes /></ProtectedRoute>} />
          <Route path="/trainer/analytics" element={<ProtectedRoute requiredLevel={2}><TrainerAnalytics /></ProtectedRoute>} />
          <Route path="/trainer/resources" element={<ProtectedRoute requiredLevel={2}><TrainerResources /></ProtectedRoute>} />
          <Route path="/trainer/drafts" element={<ProtectedRoute requiredLevel={2}><TrainerDrafts /></ProtectedRoute>} />
          <Route path="/trainer/published" element={<ProtectedRoute requiredLevel={2}><TrainerPublished /></ProtectedRoute>} />
          <Route path="/trainer/notifications" element={<ProtectedRoute requiredLevel={2}><TrainerNotifications /></ProtectedRoute>} />

          {/* Learner Routes (Level 1+) */}
          <Route path="/learner/learning" element={<ProtectedRoute requiredLevel={1}><LearnerMyLearning /></ProtectedRoute>} />
          <Route path="/learner/assessments" element={<ProtectedRoute requiredLevel={1}><LearnerAssessments /></ProtectedRoute>} />
          <Route path="/learner/certificates" element={<ProtectedRoute requiredLevel={1}><LearnerCertificates /></ProtectedRoute>} />
          <Route path="/learner/cpd" element={<ProtectedRoute requiredLevel={1}><LearnerCPDRecord /></ProtectedRoute>} />
          <Route path="/learner/notifications" element={<ProtectedRoute requiredLevel={1}><LearnerNotifications /></ProtectedRoute>} />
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
          <Route path="/superadmin/settings" element={<ProtectedRoute requiredLevel={5}><SAPlatformSettings /></ProtectedRoute>} />
          <Route path="/superadmin/notifications" element={<ProtectedRoute requiredLevel={5}><SANotifications /></ProtectedRoute>} />
        </Route>
      </Route>

      <Route path="*" element={<PageNotFound />} />
    </Routes>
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