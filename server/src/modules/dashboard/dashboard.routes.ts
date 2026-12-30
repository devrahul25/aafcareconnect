import { Router } from 'express';
import {
  getMyDashboard,
  getOrganizationDashboard,
  getSuperAdminDashboard,
  getTeamDashboard,
  listAuditLogs,
  listSubscriptions,
} from './dashboard.controller';
import { requireAuth } from '../auth/auth.middleware';
import { requireOwnOrganization, requirePermission, requireStaff, requireSuperAdmin } from '../auth/authorization.middleware';

const router = Router();
router.use(requireAuth);

router.get('/superadmin', requireSuperAdmin, getSuperAdminDashboard);
router.get('/subscriptions', requireSuperAdmin, listSubscriptions);
router.get('/audit-logs', requirePermission('admin', 'manage'), listAuditLogs);

router.get(
  '/organization/:orgId',
  requireStaff,
  requireOwnOrganization('orgId', ['current', 'null', 'undefined', 'default']),
  getOrganizationDashboard
);

// Managers and trainers: the learners assigned to them
router.get('/team', requireStaff, getTeamDashboard);

// Everyone: their own training
router.get('/me', getMyDashboard);

export const dashboardRoutes = router;
