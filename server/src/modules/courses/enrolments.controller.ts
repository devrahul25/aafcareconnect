import { Request, Response } from 'express';
import { asyncHandler } from '../../shared/utils/asyncHandler';
import { sendResponse } from '../../shared/utils/response';
import { enrolmentsService } from './enrolments.service';
import { prisma } from '../../config/database';

function isSuperAdminUser(req: Request): boolean {
    const roleMatches = (name?: string | null) =>
        Boolean(name && name.trim().toLowerCase().replace(/[\s-]+/g, '_') === 'super_admin');
    return Boolean(
        roleMatches((req.user as any)?.role) ||
        req.user?.user_roles?.some((ur: any) => roleMatches(ur.role?.name)) ||
        req.user?.email === 'admin@demo.com'
    );
}

export const listEnrolments = asyncHandler(async (req: Request, res: Response) => {
    const requestedOrgId = (req.query.organization_id || req.query.organisation_id) as string | undefined;
    let targetOrgId = req.organizationId!;
    const queryFilter: any = { ...req.query };

    const isSuperAdmin = isSuperAdminUser(req);
    const hasOrgAdminScope =
        isSuperAdmin ||
        Boolean((req as any).permissions?.has('admin:manage')) ||
        req.user?.user_roles?.some((ur: any) =>
            ['super_admin', 'org_admin', 'manager', 'trainer'].includes(ur.role?.name?.toLowerCase() || '')
        );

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
    const userId = req.query.user_id as string | undefined;
    const stats = await enrolmentsService.getEnrolmentStats(req.organizationId!, userId);
    sendResponse(res, 200, stats);
});

export const updateProgress = asyncHandler(async (req: Request, res: Response) => {
    const enrolment = await enrolmentsService.updateProgress(
        req.organizationId!,
        req.params.id as string,
        req.body.progress_percent
    );
    sendResponse(res, 200, enrolment);
});

export const completeEnrolment = asyncHandler(async (req: Request, res: Response) => {
    const enrolment = await enrolmentsService.completeEnrolment(
        req.organizationId!,
        req.params.id as string,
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
