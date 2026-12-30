import { Request, Response } from 'express';
import { prisma } from '../../config/database';
import { asyncHandler } from '../../shared/utils/asyncHandler';
import { sendResponse } from '../../shared/utils/response';
import { CertificateStatus } from '@prisma/client';
import { computeCertificateExpiry } from '../../shared/utils/date';
import { AuthenticatedRequest } from '../auth/auth.middleware';
import { authorizationService } from '../auth/authorization.service';
import { targetOrganizationId } from '../auth/super-admin.guard';
import { isLearnerOnly } from '../auth/authorization.middleware';

/** Learners only see their own certificates, and so does anyone without permission to read them. */
const ownCertificatesOnly = async (req: Request) =>
    isLearnerOnly(req) ||
    !(await authorizationService.can(req as unknown as AuthenticatedRequest, 'certificates', 'read'));

export const listCertificates = asyncHandler(async (req: Request, res: Response) => {
    const orgId = targetOrganizationId(req);
    const { user_id, status } = req.query;

    const where: any = { organization_id: orgId };
    if (user_id) where.user_id = user_id as string;
    if (await ownCertificatesOnly(req)) where.user_id = req.user!.id;
    if (status) where.status = status as CertificateStatus;

    const certs = await prisma.cPDCertificate.findMany({
        where,
        include: {
            user: { select: { id: true, full_name: true, email: true } }
        },
        orderBy: { expiry_date: 'asc' }
    });

    sendResponse(res, 200, certs);
});

export const getCertificate = asyncHandler(async (req: Request, res: Response) => {
    const orgId = targetOrganizationId(req);
    const id = req.params.id as string;
    const cert = await prisma.cPDCertificate.findFirst({
        where: { id, organization_id: orgId, ...((await ownCertificatesOnly(req)) ? { user_id: req.user!.id } : {}) },
        include: { user: { select: { id: true, full_name: true, email: true } } }
    });

    if (!cert) {
        return res.status(404).json({ success: false, error: 'Certificate not found' });
    }

    sendResponse(res, 200, cert);
});

export const createCertificate = asyncHandler(async (req: Request, res: Response) => {
    const orgId = targetOrganizationId(req);
    const { user_id, title, provider, category, issue_date, expiry_date, cpd_hours, certificate_url, verified } = req.body;

    const holder = await prisma.user.findFirst({
        where: { id: String(user_id || ''), organization_id: orgId },
        select: { id: true }
    });
    if (!holder) {
        return res.status(404).json({ success: false, error: 'User not found in this organisation' });
    }

    const now = new Date();
    const expiry = expiry_date ? new Date(expiry_date) : null;
    let status: CertificateStatus = CertificateStatus.VALID;

    if (expiry) {
        const days = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        if (days <= 0) status = CertificateStatus.EXPIRED;
        else if (days <= 90) status = CertificateStatus.EXPIRING_SOON;
    }

    const cert = await prisma.cPDCertificate.create({
        data: {
            organization_id: orgId,
            user_id: holder.id,
            title,
            provider,
            category,
            issue_date: issue_date ? new Date(issue_date) : now,
            expiry_date: expiry,
            cpd_hours: cpd_hours ? parseFloat(cpd_hours) : null,
            certificate_url,
            status,
            verified: verified !== false
        },
        include: { user: { select: { id: true, full_name: true, email: true } } }
    });

    sendResponse(res, 201, cert);
});

export const updateCertificate = asyncHandler(async (req: Request, res: Response) => {
    const orgId = targetOrganizationId(req);
    const id = req.params.id as string;
    const { title, provider, category, issue_date, expiry_date, cpd_hours, status, verified, certificate_url } = req.body;

    const data: any = {};
    if (title !== undefined) data.title = title;
    if (provider !== undefined) data.provider = provider;
    if (category !== undefined) data.category = category;
    if (issue_date !== undefined) data.issue_date = new Date(issue_date);
    if (expiry_date === null || expiry_date === '') {
        data.expiry_date = null;
        data.status = CertificateStatus.VALID;
    } else if (expiry_date !== undefined) {
        data.expiry_date = new Date(expiry_date);
        const now = new Date();
        const days = Math.ceil((data.expiry_date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        if (days <= 0) data.status = CertificateStatus.EXPIRED;
        else if (days <= 90) data.status = CertificateStatus.EXPIRING_SOON;
        else data.status = CertificateStatus.VALID;
    }
    if (cpd_hours !== undefined) data.cpd_hours = parseFloat(cpd_hours);
    if (status !== undefined) data.status = status;
    if (verified !== undefined) data.verified = verified;
    if (certificate_url !== undefined) data.certificate_url = certificate_url;

    const existing = await prisma.cPDCertificate.findFirst({ where: { id, organization_id: orgId }, select: { id: true } });
    if (!existing) {
        return res.status(404).json({ success: false, error: 'Certificate not found' });
    }

    const cert = await prisma.cPDCertificate.update({
        where: { id },
        data,
        include: { user: { select: { id: true, full_name: true, email: true } } }
    });

    sendResponse(res, 200, cert);
});

export const deleteCertificate = asyncHandler(async (req: Request, res: Response) => {
    const orgId = targetOrganizationId(req);
    const id = req.params.id as string;
    const { count } = await prisma.cPDCertificate.deleteMany({
        where: { id, organization_id: orgId }
    });
    if (count === 0) {
        return res.status(404).json({ success: false, error: 'Certificate not found' });
    }

    sendResponse(res, 204, null);
});

export const verifyCertificate = asyncHandler(async (req: Request, res: Response) => {
    const rawCode = String(req.params.code || '').trim();
    if (!rawCode) {
        return res.status(400).json({ success: false, error: 'Certificate ID is required' });
    }

    const upper = rawCode.toUpperCase();
    const isEnrPrefix = upper.startsWith('ENR-');
    const isCertPrefix = upper.startsWith('CERT-');
    const hexPart = (isEnrPrefix ? upper.slice(4) : isCertPrefix ? upper.slice(5) : upper).toLowerCase();

    if (!/^[0-9a-f-]{6,36}$/.test(hexPart)) {
        return res.status(404).json({ success: false, error: 'Certificate not found' });
    }

    const now = new Date();
    const computeStatus = (expiry: Date | null, existingStatus?: string): 'valid' | 'expiring_soon' | 'expired' => {
        if (existingStatus === 'EXPIRED') return 'expired';
        if (expiry && expiry < now) return 'expired';
        if (expiry) {
            const days = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
            if (days <= 90) return 'expiring_soon';
        }
        return existingStatus === 'EXPIRING_SOON' ? 'expiring_soon' : 'valid';
    };

    if (!isEnrPrefix) {
        const cpdCert = await prisma.cPDCertificate.findFirst({
            where: { id: { startsWith: hexPart, mode: 'insensitive' } },
            include: { user: { select: { full_name: true } } },
        });

        if (cpdCert) {
            const org = await prisma.organization.findUnique({
                where: { id: cpdCert.organization_id },
                select: { name: true, logo_url: true, certificate_logo_url: true },
            });
            const expiry = cpdCert.expiry_date ? new Date(cpdCert.expiry_date) : null;
            return sendResponse(res, 200, {
                certificate_number: `CERT-${String(cpdCert.id).substring(0, 8).toUpperCase()}`,
                title: cpdCert.title,
                holder_name: cpdCert.user?.full_name || 'Learner',
                organisation_name: org?.name || cpdCert.provider || 'AAF CareConnect',
                organisation_logo: org?.certificate_logo_url || org?.logo_url || null,
                category: cpdCert.category || 'General',
                level: 'Foundation',
                cpd_hours: Number(cpdCert.cpd_hours) || 0,
                issued_at: cpdCert.issue_date || cpdCert.created_at,
                expires_at: cpdCert.expiry_date,
                status: computeStatus(expiry, cpdCert.status),
                verified: Boolean(cpdCert.verified),
            });
        }
    }

    if (!isCertPrefix) {
        const enrolment = await prisma.courseEnrolment.findFirst({
            where: {
                id: { startsWith: hexPart, mode: 'insensitive' },
                status: 'COMPLETED',
            },
            include: {
                user: { select: { full_name: true } },
                course: {
                    select: {
                        title: true,
                        certificate_title: true,
                        certificate_enabled: true,
                        category: true,
                        level: true,
                        cpd_hours: true,
                        duration_minutes: true,
                        expiry_months: true,
                        organization: {
                            select: {
                                name: true,
                                logo_url: true,
                                certificate_logo_url: true,
                            },
                        },
                    },
                },
            },
        });

        if (enrolment && enrolment.course && enrolment.course.certificate_enabled !== false) {
            const course = enrolment.course;
            const certTitle = (course.certificate_title || course.title || 'Training Course').trim();
            const matchingCpdCert = await prisma.cPDCertificate.findFirst({
                where: {
                    organization_id: enrolment.organization_id,
                    user_id: enrolment.user_id,
                    OR: [
                        { title: { equals: certTitle, mode: 'insensitive' } },
                        { title: { equals: course.title, mode: 'insensitive' } },
                    ],
                },
            });

            const issueDate = matchingCpdCert?.issue_date || enrolment.completed_date || enrolment.updated_at;
            const expiryDate =
                matchingCpdCert?.expiry_date !== undefined && matchingCpdCert?.expiry_date !== null
                    ? matchingCpdCert.expiry_date
                    : issueDate
                    ? computeCertificateExpiry(new Date(issueDate), course.expiry_months)
                    : null;
            const hours =
                Number(course.cpd_hours) > 0
                    ? Number(course.cpd_hours)
                    : course.duration_minutes && Number(course.duration_minutes) > 0
                    ? Number((Number(course.duration_minutes) / 60).toFixed(1))
                    : 0;

            return sendResponse(res, 200, {
                certificate_number: `ENR-${String(enrolment.id).substring(0, 8).toUpperCase()}`,
                title: certTitle,
                holder_name: enrolment.user?.full_name || 'Learner',
                organisation_name: course.organization?.name || 'AAF CareConnect',
                organisation_logo: course.organization?.certificate_logo_url || course.organization?.logo_url || null,
                category: course.category || 'General',
                level: course.level || 'Foundation',
                cpd_hours: hours,
                issued_at: issueDate,
                expires_at: expiryDate,
                status: computeStatus(expiryDate, matchingCpdCert?.status),
                verified: true,
            });
        }
    }

    return res.status(404).json({ success: false, error: 'Certificate not found' });
});
