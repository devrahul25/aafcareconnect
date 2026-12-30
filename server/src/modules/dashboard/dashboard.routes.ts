import { Router } from 'express';
import { getSuperAdminDashboard, getOrganizationDashboard, getManagerDashboard } from './dashboard.controller';
import { requireAuth } from '../auth/auth.middleware';
import { requireOwnOrganization, requireStaff, requireSuperAdmin } from '../auth/authorization.middleware';

const router = Router();

// Dashboard for Super Admin
router.get('/superadmin', requireAuth, requireSuperAdmin, getSuperAdminDashboard);

// Dashboard for Organization Workspace
router.get(
  '/organization/:orgId',
  requireAuth,
  requireStaff,
  requireOwnOrganization('orgId', ['current', 'null', 'undefined', 'default']),
  getOrganizationDashboard
);
// Dashboard for Manager
router.get('/manager', requireAuth, requireStaff, getManagerDashboard);

export const dashboardRoutes = router;
