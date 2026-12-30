import { Router } from 'express';
import { 
  createOrganization, listOrganizations, updateOrganization, deleteOrganization,
  getOrganizationTypes, addOrganizationType, deleteOrganizationType, getOrganization,
  listOrganizationCourses, giveOrganizationCourses, takeOrganizationCourses
} from './organizations.controller';
import { requireAuth } from '../auth/auth.middleware';
import { requireOwnOrganization, requirePermission, requireSuperAdmin, superAdminOnlyFields } from '../auth/authorization.middleware';

const router = Router();

// --- Organization Type Options ---
router.get('/types', requireAuth, getOrganizationTypes);
router.post('/types', requireAuth, requireSuperAdmin, addOrganizationType);
router.delete('/types/:id', requireAuth, requireSuperAdmin, deleteOrganizationType);

// Endpoint to create an organisation (Super Admin only)
router.post('/', requireAuth, requireSuperAdmin, createOrganization);

// Endpoint to list organisations (Super Admin only)
router.get('/', requireAuth, requireSuperAdmin, listOrganizations);

// Endpoint to get a specific organisation
router.get('/:id', requireAuth, requireOwnOrganization('id'), getOrganization);

// Endpoint to update an organisation
router.put(
  '/:id',
  requireAuth,
  requireOwnOrganization('id'),
  requirePermission('organization', 'manage'),
  superAdminOnlyFields('status', 'assigned_template_ids'),
  updateOrganization
);

// The courses an organisation may use (Super Admin only)
router.get('/:id/courses', requireAuth, requireSuperAdmin, listOrganizationCourses);
router.post('/:id/courses', requireAuth, requireSuperAdmin, giveOrganizationCourses);
router.post('/:id/courses/remove', requireAuth, requireSuperAdmin, takeOrganizationCourses);

// Endpoint to delete an organisation (Super Admin only)
router.delete('/:id', requireAuth, requireSuperAdmin, deleteOrganization);

export const organizationsRoutes = router;
