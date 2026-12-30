import { Router, Request, Response, NextFunction } from 'express';
import * as controller from './enrolments.controller';
import * as validator from './enrolments.validator';
import { validate } from '../../middleware/validate';
import { requireAuth, AuthenticatedRequest } from '../auth/auth.middleware';
import { requirePermission } from '../auth/authorization.middleware';
import { authorizationService } from '../auth/authorization.service';
import { tenantContext } from '../../middleware/tenantContext';

const router = Router();

// Apply common middlewares
router.use(requireAuth, tenantContext);

// Allow users to read their own enrolments; otherwise enforce courses:read
const requireReadOwnOrCourses = async (req: Request, res: Response, next: NextFunction) => {
    const authReq = req as unknown as AuthenticatedRequest;
    const requestedUserId = (req.query.userId || req.query.user_id) as string | undefined;
    if (requestedUserId && requestedUserId === authReq.user?.id) {
        return next();
    }
    const allowed = await authorizationService.can(authReq, 'courses', 'read');
    if (allowed) {
        return next();
    }
    return res.status(403).json({
        success: false,
        error: 'Forbidden: Insufficient permissions for courses:read',
        code: 'AUTH_FORBIDDEN',
    });
};

// Allow course assignment/unassignment for users with courses:create OR courses:delete OR learners:update
const requireAssignCoursePermission = async (req: Request, res: Response, next: NextFunction) => {
    const authReq = req as unknown as AuthenticatedRequest;
    const canCreateCourse = await authorizationService.can(authReq, 'courses', 'create');
    const canDeleteCourse = await authorizationService.can(authReq, 'courses', 'delete');
    const canUpdateLearners = await authorizationService.can(authReq, 'learners', 'update');
    if (canCreateCourse || canDeleteCourse || canUpdateLearners) {
        return next();
    }
    return res.status(403).json({
        success: false,
        error: 'Forbidden: Insufficient permissions for courses:create',
        code: 'AUTH_FORBIDDEN',
    });
};

// Enrolment Routes
router.get('/', requireReadOwnOrCourses, controller.listEnrolments);
router.get('/stats', requireReadOwnOrCourses, controller.getStats);
router.get('/:id', requirePermission('courses', 'read'), controller.getEnrolment);
router.post('/bulk', requireAssignCoursePermission, validate(validator.bulkEnrolmentSchema), controller.createEnrolments);
router.post('/', requireAssignCoursePermission, validate(validator.createEnrolmentSchema), controller.createEnrolment);
router.patch('/:id', requirePermission('courses', 'update'), validate(validator.updateEnrolmentSchema), controller.updateEnrolment);
router.delete('/:id', requireAssignCoursePermission, controller.deleteEnrolment);

// Progress Tracking
router.post('/:id/progress', validate(validator.updateProgressSchema), controller.updateProgress);
router.post('/:id/complete', validate(validator.completeEnrolmentSchema), controller.completeEnrolment);

// Learner specific endpoints (Requires only a valid JWT auth and matching enrolment, handled in service)
router.get('/course/:courseId/learner-view', controller.getLearnerCourse);
router.post('/course/:courseId/lesson-progress', controller.updateLessonProgress);

export const enrolmentsRoutes = router;
