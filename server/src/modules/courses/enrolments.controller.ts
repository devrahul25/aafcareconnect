import { Request, Response } from 'express';
import { asyncHandler } from '../../shared/utils/asyncHandler';
import { sendResponse } from '../../shared/utils/response';
import { enrolmentsService } from './enrolments.service';
import { prisma } from '../../config/database';
import { isSuperAdmin as isSuperAdminUser, targetOrganizationId } from '../auth/super-admin.guard';
import { isLearnerOnly } from '../auth/authorization.middleware';
import { AppError } from '../../shared/errors/AppError';
import { AuthenticatedRequest } from '../auth/auth.middleware';
import { authorizationService } from '../auth/authorization.service';

export const listEnrolments = asyncHandler(async (req: Request, res: Response) => {
    const requestedOrgId = (req.query.organization_id || req.query.organisation_id) as string | undefined;
    let targetOrgId = req.organizationId!;
    const queryFilter: any = { ...req.query };

    const isSuperAdmin = isSuperAdminUser(req);
    // Goes by permission, not by role name, so an organisation's own roles see what they were given
    const hasOrgAdminScope =
        isSuperAdmin ||
        (!isLearnerOnly(req) &&
            (await authorizationService.can(req as unknown as AuthenticatedRequest, 'courses', 'read')));

    if (isSuperAdmin) {
        if (requestedOrgId) {
            targetOrgId = requestedOrgId;
        } else if (req.query.userId || req.query.user_id) {
            const targetUser = await prisma.user.findUnique({
                where: { id: (req.query.userId || req.query.user_id) as string },
                select: { organization_id: true },
            });
            if (targetUser?.organization_id) {
                targetOrgId = targetUser.organization_id;
            }
        }
    } else if (!hasOrgAdminScope && req.user?.id) {
        // Learners can only ever read their own course enrolments
        queryFilter.userId = req.user.id;
        delete queryFilter.user_id;
    }

    const enrolments = await enrolmentsService.getEnrolments(targetOrgId, queryFilter);
    sendResponse(res, 200, enrolments);
});

export const getEnrolment = asyncHandler(async (req: Request, res: Response) => {
    const enrolment = await enrolmentsService.getEnrolmentById(req.organizationId!, req.params.id as string);
    if (isLearnerOnly(req) && enrolment.user_id !== req.user!.id) {
        throw new AppError('Enrolment not found', 404, 'NOT_FOUND');
    }
    sendResponse(res, 200, enrolment);
});

export const createEnrolment = asyncHandler(async (req: Request, res: Response) => {
    let targetOrgId = req.organizationId!;

    if (isSuperAdminUser(req)) {
        const targetUser = await prisma.user.findUnique({
            where: { id: req.body.user_id },
            select: { organization_id: true },
        });
        if (targetUser?.organization_id) {
            targetOrgId = targetUser.organization_id;
        }
    }

    const enrolment = await enrolmentsService.createEnrolment(targetOrgId, req.body);
    sendResponse(res, 201, enrolment);
});

export const createEnrolments = asyncHandler(async (req: Request, res: Response) => {
    const result = await enrolmentsService.createEnrolments(
        targetOrganizationId(req),
        req.body.course_id,
        req.body.user_ids
    );
    sendResponse(res, 201, result);
});

export const updateEnrolment = asyncHandler(async (req: Request, res: Response) => {
    const enrolment = await enrolmentsService.updateEnrolment(req.organizationId!, req.params.id as string, req.body);
    sendResponse(res, 200, enrolment);
});

export const deleteEnrolment = asyncHandler(async (req: Request, res: Response) => {
    let targetOrgId = req.organizationId!;
    if (isSuperAdminUser(req)) {
        const requestedOrgId = (req.query.organization_id || req.query.organisation_id) as string | undefined;
        if (requestedOrgId) {
            targetOrgId = requestedOrgId;
        } else {
            const existing = await prisma.courseEnrolment.findUnique({
                where: { id: req.params.id as string },
                select: { organization_id: true },
            });
            if (existing?.organization_id) {
                targetOrgId = existing.organization_id;
            }
        }
    }
    await enrolmentsService.deleteEnrolment(targetOrgId, req.params.id as string);
    sendResponse(res, 204, null);
});

export const getStats = asyncHandler(async (req: Request, res: Response) => {
    const userId = isLearnerOnly(req) ? req.user!.id : (req.query.user_id as string | undefined);
    const stats = await enrolmentsService.getEnrolmentStats(req.organizationId!, userId);
    sendResponse(res, 200, stats);
});

export const updateProgress = asyncHandler(async (req: Request, res: Response) => {
    const enrolment = await enrolmentsService.updateProgress(
        req.organizationId!,
        req.params.id as string,
        req.user!.id,
        req.body.progress_percent
    );
    sendResponse(res, 200, enrolment);
});

export const completeEnrolment = asyncHandler(async (req: Request, res: Response) => {
    const enrolment = await enrolmentsService.completeEnrolment(
        req.organizationId!,
        req.params.id as string,
        req.user!.id,
        req.body.score
    );
    sendResponse(res, 200, enrolment);
});

export const getLearnerCourse = asyncHandler(async (req: Request, res: Response) => {
    const enrolment = await enrolmentsService.getLearnerCourse(
        req.organizationId!, 
        req.user!.id, 
        req.params.courseId as string
    );
    sendResponse(res, 200, enrolment);
});

export const updateLessonProgress = asyncHandler(async (req: Request, res: Response) => {
    const progress = await enrolmentsService.updateLessonProgress(
        req.organizationId!,
        req.user!.id,
        req.params.courseId as string,
        req.body
    );
    sendResponse(res, 200, progress);
});
