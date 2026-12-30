import { Request, Response } from 'express';
import { asyncHandler } from '../../shared/utils/asyncHandler';
import { sendResponse } from '../../shared/utils/response';
import { complianceService } from './compliance.service';
import { AppError } from '../../shared/errors/AppError';
import { AuthenticatedRequest } from '../auth/auth.middleware';
import { isLearnerOnly } from '../auth/authorization.middleware';
import { authorizationService } from '../auth/authorization.service';
import { targetOrganizationId } from '../auth/super-admin.guard';

const canReadAllRecords = async (req: Request) =>
    !isLearnerOnly(req) && authorizationService.can(req as unknown as AuthenticatedRequest, 'compliance', 'read');

// ─── Real-Time Compliance Intelligence ────────────────────────────────────────

export const getSummary = asyncHandler(async (req: Request, res: Response) => {
    const summary = await complianceService.getSummary(targetOrganizationId(req));
    sendResponse(res, 200, summary);
});

export const getStaffMatrix = asyncHandler(async (req: Request, res: Response) => {
    const matrix = await complianceService.getStaffMatrix(targetOrganizationId(req));
    sendResponse(res, 200, matrix);
});

export const getExpiringCerts = asyncHandler(async (req: Request, res: Response) => {
    const certs = await complianceService.getExpiringCerts(targetOrganizationId(req));
    sendResponse(res, 200, certs);
});

export const getMandatoryTraining = asyncHandler(async (req: Request, res: Response) => {
    const training = await complianceService.getMandatoryTraining(targetOrganizationId(req));
    sendResponse(res, 200, training);
});

export const getAlerts = asyncHandler(async (req: Request, res: Response) => {
    const alerts = await complianceService.getAlerts(targetOrganizationId(req));
    sendResponse(res, 200, alerts);
});

export const sendReminder = asyncHandler(async (req: Request, res: Response) => {
    const result = await complianceService.sendReminder(targetOrganizationId(req), req.body);
    sendResponse(res, 200, result);
});

export const renewCertificate = asyncHandler(async (req: Request, res: Response) => {
    const result = await complianceService.renewCertificate(targetOrganizationId(req), req.body);
    sendResponse(res, 200, result);
});

export const assignTraining = asyncHandler(async (req: Request, res: Response) => {
    const result = await complianceService.assignTraining(targetOrganizationId(req), req.body);
    sendResponse(res, 201, result);
});

// ─── Standard Compliance Records ──────────────────────────────────────────────

export const listRecords = asyncHandler(async (req: Request, res: Response) => {
    const records = await complianceService.getRecords(targetOrganizationId(req), {
        ...req.query,
        userId: (await canReadAllRecords(req)) ? req.query.userId : req.user!.id,
    });
    sendResponse(res, 200, records);
});

export const getRecord = asyncHandler(async (req: Request, res: Response) => {
    const record = await complianceService.getRecordById(targetOrganizationId(req), req.params.id as string);
    const isOwn = record.assigned_to_id === req.user!.id || record.carer_id === req.user!.id;
    if (!isOwn && !(await canReadAllRecords(req))) {
        throw new AppError('Compliance record not found', 404, 'NOT_FOUND');
    }
    sendResponse(res, 200, record);
});

export const createRecord = asyncHandler(async (req: Request, res: Response) => {
    const record = await complianceService.createRecord(targetOrganizationId(req), req.body);
    sendResponse(res, 201, record);
});

export const updateRecord = asyncHandler(async (req: Request, res: Response) => {
    const record = await complianceService.updateRecord(targetOrganizationId(req), req.params.id as string, req.body);
    sendResponse(res, 200, record);
});

export const deleteRecord = asyncHandler(async (req: Request, res: Response) => {
    await complianceService.deleteRecord(targetOrganizationId(req), req.params.id as string);
    sendResponse(res, 204, null);
});

export const getStats = asyncHandler(async (req: Request, res: Response) => {
    const stats = await complianceService.getStats(targetOrganizationId(req));
    sendResponse(res, 200, stats);
});
