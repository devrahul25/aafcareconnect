import { Router, Request, Response, NextFunction } from 'express';
import { UsersController } from './users.controller';
import { requireAuth, AuthenticatedRequest } from '../auth/auth.middleware';
import { requirePermission } from '../auth/authorization.middleware';
import { authorizationService } from '../auth/authorization.service';
import { guardInvitedEmail, guardRoleAssignment, guardTargetUser } from '../auth/super-admin.guard';
import { asyncHandler } from '../../shared/utils/asyncHandler';

const router = Router();

// All routes require authentication
router.use(requireAuth);
router.param('userId', guardTargetUser);

// Read access middleware for listing users (allows users:read or learners:read when filtering by learner)
const requireUsersListPermission = async (req: Request, res: Response, next: NextFunction) => {
    const authReq = req as unknown as AuthenticatedRequest;
    const canReadUsers = await authorizationService.can(authReq, 'users', 'read');
    const canReadLearners = req.query.role === 'learner' && await authorizationService.can(authReq, 'learners', 'read');
    if (canReadUsers || canReadLearners) {
        return next();
    }
    return res.status(403).json({
        success: false,
        error: 'Forbidden: Insufficient permissions for users:read',
        code: 'AUTH_FORBIDDEN'
    });
};

// Get all users (admin/org_manager/authorized staff)
router.get(
    '/',
    requireUsersListPermission,
    asyncHandler(UsersController.getUsers)
);

// Get pending approvals
router.get(
    '/pending-approvals',
    requirePermission('users', 'manage'),
    asyncHandler(UsersController.getPendingApprovals)
);

// Invite staff
router.post(
    '/invite',
    requirePermission('users', 'manage'),
    guardRoleAssignment,
    guardInvitedEmail,
    asyncHandler(UsersController.inviteUser)
);

// Get user profile (Full detail)
router.get(
    '/:userId/profile',
    requirePermission('users', 'read'),
    asyncHandler(UsersController.getUserProfile)
);

// Update user responsibilities
router.put(
    '/:userId/responsibilities',
    requirePermission('users', 'manage'),
    asyncHandler(UsersController.updateUserResponsibilities)
);

// Update user permissions
router.patch(
    '/:userId/permissions',
    requirePermission('users', 'manage'),
    asyncHandler(UsersController.updatePermissions)
);

// Assigned Learners
router.get(
    '/:userId/assigned-learners',
    requirePermission('users', 'read'),
    asyncHandler(UsersController.getAssignedLearners)
);
router.post(
    '/:userId/assigned-learners',
    requirePermission('users', 'manage'),
    asyncHandler(UsersController.assignLearner)
);
router.delete(
    '/:userId/assigned-learners/:learnerId',
    requirePermission('users', 'manage'),
    asyncHandler(UsersController.unassignLearner)
);

// Activity Logs
router.get(
    '/:userId/activity',
    requirePermission('users', 'read'),
    asyncHandler(UsersController.getUserActivityLogs)
);

// Get user by ID
router.get(
    '/:userId',
    requirePermission('users', 'read'),
    asyncHandler(UsersController.getUser)
);

// Delete user
router.delete(
    '/:userId',
    requirePermission('users', 'manage'),
    asyncHandler(UsersController.deleteUser)
);

// Approve user
router.post(
    '/:userId/approve',
    requirePermission('users', 'manage'),
    guardRoleAssignment,
    asyncHandler(UsersController.approveUser)
);

// Reject user
router.post(
    '/:userId/reject',
    requirePermission('users', 'manage'),
    asyncHandler(UsersController.rejectUser)
);

// Update user role
router.patch(
    '/:userId/role',
    requirePermission('users', 'manage'),
    guardRoleAssignment,
    asyncHandler(UsersController.updateUserRole)
);

// Update user status (suspend/activate)
router.patch(
    '/:userId/status',
    requirePermission('users', 'manage'),
    asyncHandler(UsersController.updateUserStatus)
);

export default router;
